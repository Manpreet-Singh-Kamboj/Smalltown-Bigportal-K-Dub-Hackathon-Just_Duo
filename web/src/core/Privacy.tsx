import { useEffect } from 'react';

/** Placeholder. The real privacy policy is still to be written (TBD); sign-up already asks people to accept it. */
export function Privacy() {
  useEffect(() => {
    document.title = 'Privacy policy | Fergie';
  }, []);
  return (
    <main>
      <h1>Privacy policy</h1>
      <p><strong>To be written.</strong> The full privacy policy for the Fergie portal is not ready yet.</p>
      <p>Until it is, this is how the site already works:</p>
      <ul>
        <li>Your email address and profile are private. Other people see only the name you choose.</li>
        <li>Businesses and hosts see numbers for groups of people, never who you are.</li>
        <li>We don't sell your details or show you ads.</li>
      </ul>
    </main>
  );
}
