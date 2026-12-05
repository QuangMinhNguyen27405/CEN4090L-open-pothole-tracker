// Google closed the legacy AutocompleteService to new Cloud projects in March 2025,
// so search goes through AutocompleteSuggestion (Places API (New)).
export type PlacesLibrary = Pick<google.maps.PlacesLibrary, "AutocompleteSuggestion">;

export type AddressSuggestion = {
  id: string;
  text: string;
  resolve: () => Promise<{ lat: number; lng: number } | null>;
};

export async function searchAddresses(
  places: PlacesLibrary,
  input: string,
  sessionToken?: google.maps.places.AutocompleteSessionToken,
): Promise<AddressSuggestion[]> {
  if (!input.trim()) return [];
  const { suggestions } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input, sessionToken });
  return suggestions.flatMap(({ placePrediction }) => {
    if (!placePrediction) return [];
    return [{
      id: placePrediction.placeId,
      text: placePrediction.text.toString(),
      resolve: async () => {
        const place = placePrediction.toPlace();
        await place.fetchFields({ fields: ["location"] });
        return place.location ? { lat: place.location.lat(), lng: place.location.lng() } : null;
      },
    }];
  });
}
