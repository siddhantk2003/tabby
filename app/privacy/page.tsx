import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "Privacy policy · splityy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="29 November 2026">
      <p>
        splityy helps friends split trip and outing expenses. This page explains what we store, why, and who can see it.
      </p>
      <section>
        <h2>What we store</h2>
        <ul>
          <li>From Google sign-in: your name, email address and profile picture.</li>
          <li>Your UPI ID, if you choose to add one, so friends can pay you.</li>
          <li>The groups you create or join, and the expenses, payments and receipt photos added to them.</li>
        </ul>
      </section>
      <section>
        <h2>Who can see it</h2>
        <p>
          Your name, picture and UPI ID are visible to people in your groups. Expenses, payments and receipts are visible
          only to members of the group they belong to. We don&apos;t sell your data, show ads, or share it with anyone
          else.
        </p>
      </section>
      <section>
        <h2>Where it&apos;s kept</h2>
        <p>
          Data is stored with Supabase (servers in Mumbai, India) and the app is served by Vercel. Both only process it
          to run splityy. The app may keep a copy of pages and unsent expenses on your phone so it works offline.
        </p>
      </section>
      <section>
        <h2>Google data</h2>
        <p>
          We only use your Google name, email and picture to sign you in and show who you are to your groups. We don&apos;t
          access anything else in your Google account.
        </p>
      </section>
      <section>
        <h2>Deleting your data</h2>
        <p>
          You can leave groups once you&apos;re settled up. To delete your account and everything tied to it, contact us
          using the support email shown on the Google sign-in screen, and we&apos;ll remove it.
        </p>
      </section>
    </LegalPage>
  );
}
