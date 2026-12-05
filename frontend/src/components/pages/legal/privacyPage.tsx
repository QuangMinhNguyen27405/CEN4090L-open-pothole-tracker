import { Link } from "react-router-dom";
import LegalPage, { ContactLink } from "./legalPage";

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={<p>This policy explains what OpenPotholeMap collects, why, who receives it, and the choices you have. We do not sell your personal information or share it for advertising.</p>}
      sections={[
        {
          heading: "Information we collect",
          body: <>
            <p><strong>Account information.</strong> Your email address, username, and either a securely hashed password or, if you sign in with Google, your Google account identifier and profile photo link. We also record when you accepted these terms.</p>
            <p><strong>Pothole reports.</strong> When camera mode finds a pothole, we save that camera frame with its GPS location, GPS accuracy, capture time, and the detection confidence, linked to your account.</p>
            <p><strong>Confirmations and notifications.</strong> Your answers about whether a pothole is still there, the notifications we create for you, and your notification preferences.</p>
            <p><strong>Location.</strong> Your browser shares your location with the app, after you allow it, to center the map, plan routes, attach a location to reports, and check for potholes ahead while you drive. We store a location only as part of a report.</p>
            <p><strong>Technical data.</strong> Our servers briefly process your IP address to keep the service secure, for example to limit repeated sign-in attempts.</p>
          </>,
        },
        {
          heading: "Camera mode",
          body: <>
            <p>While camera mode is on, the app sends about one camera frame per second to our server, which forwards it to our image-analysis provider to check for potholes. We do not keep frames without a pothole. Frames with a pothole are saved and shown publicly on the map with their location.</p>
            <p>Please point the camera at the road and avoid capturing people. If a saved photo shows you, your vehicle, or your license plate, email us and we will review it for removal.</p>
          </>,
        },
        {
          heading: "What is public",
          body: <p>Pothole locations, photos, detection confidence, report counts, review status, and confirmation totals are visible to anyone using the map. Your email address is never shown publicly. Reports are not shown with your name.</p>,
        },
        {
          heading: "How we use information",
          body: <ul>
            <li>To run the map, detect and merge pothole reports, and warn drivers about potholes ahead.</li>
            <li>To manage your account, sign you in, and keep your account secure.</li>
            <li>To send in-app notifications you have turned on.</li>
            <li>To moderate reports and prevent abuse.</li>
          </ul>,
        },
        {
          heading: "Service providers",
          body: <>
            <p>We rely on these providers, which process data under their own terms and privacy policies:</p>
            <ul>
              <li><strong>Google Maps Platform</strong> for the map, address search, and routes. Searches, map views, and route endpoints are sent to Google. See the <a className="underline" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google Privacy Policy</a>.</li>
              <li><strong>Google Firebase Authentication</strong> when you choose to sign in with Google.</li>
              <li><strong>Roboflow</strong> to analyze camera frames for potholes.</li>
              <li>Our hosting provider, which stores the database and saved photos.</li>
            </ul>
            <p>We may also disclose information when required by law or to protect the safety of people using the service.</p>
          </>,
        },
        {
          heading: "Cookies and local storage",
          body: <p>We use one essential cookie that keeps you signed in. It cannot be read by scripts and expires after two weeks. Your browser also stores your theme choice and whether you have seen the camera safety notice. We do not use advertising or analytics cookies. Google Maps may set its own cookies when the map loads.</p>,
        },
        {
          heading: "Retention and deletion",
          body: <>
            <p>We keep your account information until you delete your account. You can delete it at any time under <Link className="underline" to="/profile#settings">Profile, Settings, Privacy Settings</Link>. Deletion immediately removes your email, username, sign-in details, confirmations, notifications, and preferences.</p>
            <p>Pothole reports and photos you submitted remain on the map without any link to you, because other drivers rely on them. Deleted data may remain in routine backups until they are overwritten.</p>
          </>,
        },
        {
          heading: "Your choices and rights",
          body: <ul>
            <li><strong>Access and portability:</strong> download your data as a file from Privacy Settings.</li>
            <li><strong>Correction:</strong> edit your username and email on your profile.</li>
            <li><strong>Deletion:</strong> delete your account from Privacy Settings.</li>
            <li><strong>Notifications:</strong> turn each type on or off under Notification Preferences.</li>
            <li><strong>Location and camera:</strong> you can deny or revoke these permissions in your browser at any time; the map still works without them.</li>
            <li>For any other request, including photo removal, email <ContactLink />. We respond within 30 days.</li>
          </ul>,
        },
        {
          heading: "Security",
          body: <p>We hash passwords, keep the sign-in cookie out of reach of page scripts, limit repeated sign-in attempts, and sign out other devices when you change your password. No system is perfectly secure, so please use a unique password.</p>,
        },
        {
          heading: "Children",
          body: <p>OpenPotholeMap is not directed to children under 13, and we do not knowingly collect their information. If you believe a child under 13 has an account, email us and we will delete it.</p>,
        },
        {
          heading: "Changes and contact",
          body: <p>We will post changes here and update the effective date. For material changes we will show a notice in the app. Questions: <ContactLink />.</p>,
        },
      ]}
    />
  );
}
