import { Link } from "react-router-dom";
import LegalPage, { ContactLink } from "./legalPage";

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Use"
      intro={<p>These terms govern your use of OpenPotholeMap. By creating an account, signing in with Google, or using the map, you agree to them and to our <Link className="underline" to="/privacy">Privacy Policy</Link>.</p>}
      sections={[
        {
          heading: "Who can use OpenPotholeMap",
          body: <p>You must be at least 13 years old. If you are under 18, you need permission from a parent or guardian.</p>,
        },
        {
          heading: "Safety comes first",
          body: <ul>
            <li>Never use, look at, or touch the app while driving. Set it up before you drive, or let a passenger operate it.</li>
            <li>Mount your phone securely and follow all traffic and phone-use laws where you are.</li>
            <li>Do not stop, park, or walk into traffic to photograph a pothole.</li>
            <li>Pothole warnings are a convenience. They are never a substitute for watching the road.</li>
          </ul>,
        },
        {
          heading: "Information on the map",
          body: <>
            <p>Pothole reports come from automated detection and from other people. They may be missing, out of date, misplaced, or wrong. Routes come from Google and may not reflect road conditions.</p>
            <p>OpenPotholeMap is an independent service. It is not operated by, affiliated with, or endorsed by any government agency, road authority, or insurance company. Links to claim resources are for convenience; we do not file claims for you or guarantee any outcome.</p>
          </>,
        },
        {
          heading: "Your account",
          body: <p>Keep your sign-in details private and give accurate information. You are responsible for activity on your account. Tell us at <ContactLink /> if you think someone else is using it.</p>,
        },
        {
          heading: "Your reports and photos",
          body: <>
            <p>You keep ownership of what you submit. You give OpenPotholeMap a worldwide, non-exclusive, royalty-free license to store, display, and share your reports, photos, and their locations with the public to operate and improve the map. This license continues for reports kept after you delete your account, as described in the Privacy Policy.</p>
            <p>Only submit content you have the right to share. Point the camera at the road and avoid capturing people.</p>
          </>,
        },
        {
          heading: "Acceptable use",
          body: <ul>
            <li>Do not submit false, misleading, or duplicate reports on purpose.</li>
            <li>Do not upload content that is unlawful, harassing, or invades someone's privacy.</li>
            <li>Do not attack, overload, scrape, or try to break into the service or other accounts.</li>
            <li>Do not bypass rate limits, security, or moderation.</li>
          </ul>,
        },
        {
          heading: "Moderation and ending access",
          body: <p>We may review, reject, or remove reports, and we may suspend or close accounts that break these terms or put others at risk. You can stop using the service and delete your account at any time.</p>,
        },
        {
          heading: "Third-party services",
          body: <p>The map and routes are provided by Google Maps. By using them you also agree to the <a className="underline" href="https://maps.google.com/help/terms_maps/" target="_blank" rel="noopener noreferrer">Google Maps/Google Earth Additional Terms of Service</a> and the <a className="underline" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google Privacy Policy</a>.</p>,
        },
        {
          heading: "Disclaimers",
          body: <p>OpenPotholeMap is provided "as is" and "as available," without warranties of any kind, including accuracy, availability, or fitness for a particular purpose, to the fullest extent the law allows.</p>,
        },
        {
          heading: "Limitation of liability",
          body: <p>To the fullest extent the law allows, OpenPotholeMap and the people who run it are not liable for indirect, incidental, or consequential damages, or for vehicle damage, injury, or loss arising from your use of or reliance on the service. Some places do not allow these limits, so they may not apply to you.</p>,
        },
        {
          heading: "Changes and contact",
          body: <p>We may update these terms. We will post changes here and update the effective date, and we will show a notice in the app for material changes. Continuing to use the service after that means you accept the update. Questions: <ContactLink />.</p>,
        },
      ]}
    />
  );
}
