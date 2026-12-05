import assert from "node:assert/strict";
import { test } from "node:test";
import { searchAddresses, type PlacesLibrary } from "../src/utils/addressSearch.ts";

function fakePlaces(suggestions: unknown[], calls: unknown[] = []): PlacesLibrary {
  return {
    AutocompleteSuggestion: {
      fetchAutocompleteSuggestions: async (request: unknown) => {
        calls.push(request);
        return { suggestions };
      },
    },
  } as unknown as PlacesLibrary;
}

function prediction(placeId: string, text: string, location: { lat: number; lng: number } | null) {
  const fetched: unknown[] = [];
  return {
    fetched,
    suggestion: {
      placePrediction: {
        placeId,
        text: { toString: () => text },
        toPlace: () => {
          const place: { location?: { lat: () => number; lng: () => number } | null; fetchFields: (options: unknown) => Promise<void> } = {
            location: undefined,
            fetchFields: async (options) => {
              fetched.push(options);
              place.location = location && { lat: () => location.lat, lng: () => location.lng };
            },
          };
          return place;
        },
      },
    },
  };
}

test("returns no suggestions for blank input without calling Google", async () => {
  const calls: unknown[] = [];
  assert.deepEqual(await searchAddresses(fakePlaces([], calls), "   "), []);
  assert.equal(calls.length, 0);
});

test("maps place predictions and sends the input and session token", async () => {
  const calls: unknown[] = [];
  const token = {};
  const first = prediction("p1", "1 Main St, Tallahassee, FL", { lat: 30.44, lng: -84.28 });
  const results = await searchAddresses(
    fakePlaces([first.suggestion, { placePrediction: null }], calls),
    "1 Main",
    token as google.maps.places.AutocompleteSessionToken,
  );
  assert.deepEqual(calls, [{ input: "1 Main", sessionToken: token }]);
  assert.deepEqual(results.map(({ id, text }) => ({ id, text })), [{ id: "p1", text: "1 Main St, Tallahassee, FL" }]);
});

test("resolves a suggestion to coordinates by fetching only its location", async () => {
  const first = prediction("p1", "1 Main St", { lat: 30.44, lng: -84.28 });
  const [result] = await searchAddresses(fakePlaces([first.suggestion]), "1 Main");
  assert.deepEqual(await result!.resolve(), { lat: 30.44, lng: -84.28 });
  assert.deepEqual(first.fetched, [{ fields: ["location"] }]);
});

test("resolves to null when Google returns no location", async () => {
  const first = prediction("p1", "Somewhere", null);
  const [result] = await searchAddresses(fakePlaces([first.suggestion]), "Some");
  assert.equal(await result!.resolve(), null);
});

test("propagates Google errors so the caller can report them", async () => {
  const places = {
    AutocompleteSuggestion: {
      fetchAutocompleteSuggestions: async () => { throw new Error("PERMISSION_DENIED"); },
    },
  } as unknown as PlacesLibrary;
  await assert.rejects(searchAddresses(places, "x"), /PERMISSION_DENIED/);
});
