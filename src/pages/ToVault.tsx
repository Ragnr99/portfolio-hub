import { useEffect } from 'react'

// Mana Vault and its battler moved to their own site. In production the static pages in
// public/deckbook and public/battler forward first; this covers in-app and dev-server visits.
export default function ToVault({ to }: { to: string }) {
  useEffect(() => { window.location.replace(to) }, [to])
  return <p className="text-center text-gray-500 dark:text-gray-400"><a href={to} className="underline">Continue to Mana Vault</a></p>
}
