import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "Terms · splityy" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service" updated="29 November 2026">
      <p>By using splityy you agree to these terms.</p>
      <section>
        <h2>What splityy does</h2>
        <p>
          splityy keeps track of shared expenses and who owes whom. It doesn&apos;t move money: payments happen in your own
          UPI app, and you record them in splityy yourself.
        </p>
      </section>
      <section>
        <h2>Your responsibilities</h2>
        <ul>
          <li>Enter amounts and payments honestly, and only record payments you actually made.</li>
          <li>Only add receipts and details you&apos;re comfortable sharing with your group.</li>
          <li>Keep your Google account secure; anyone signed in as you can act as you.</li>
        </ul>
      </section>
      <section>
        <h2>No guarantees</h2>
        <p>
          splityy is provided as is. We do our best to keep balances correct and the app available, but please check
          amounts before you pay. We aren&apos;t responsible for payments made outside the app or disputes between
          friends.
        </p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>We may update these terms; the date above shows the latest version.</p>
      </section>
    </LegalPage>
  );
}
