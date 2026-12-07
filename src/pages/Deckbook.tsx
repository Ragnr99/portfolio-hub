import { ExternalLink, Layers } from 'lucide-react'

// The Deckbook is a self-contained single-page app, built by the Commander
// Deckbook pipeline (_build/rebuild.py) and copied into /public/deckbook-app.
// Deliberately a different path from this /deckbook route, so a direct load or
// refresh lands on this page rather than the static app index. Card images load
// from Scryfall's CDN, so the copy here is one ~800KB file.
declare const __BUILD_ID__: string
// ?v= changes on every deploy, so the browser fetches the new Mana Vault instead of a cached copy.
const APP_URL = `${import.meta.env.BASE_URL}deckbook-app/index.html?v=${__BUILD_ID__}`

export default function Deckbook() {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl flex items-center justify-center bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-300">
            <Layers size={28} />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Mana Vault</h1>
            <p className="text-gray-500 dark:text-gray-400">
              My Magic: The Gathering decks and card collection.
            </p>
          </div>
        </div>
        <a
          href={APP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-4 py-2.5 bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-lg hover:opacity-85 transition-opacity font-medium"
        >
          Open full screen <ExternalLink size={16} />
        </a>
      </div>

      <div className="rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm bg-gray-900">
        <iframe
          src={APP_URL}
          title="Mana Vault"
          className="w-full h-[82vh] block border-0"
          loading="lazy"
        />
      </div>

      <div className="text-sm text-gray-500 dark:text-gray-400 space-y-2">
        <p>
          Pick a commander at the top, then browse builds, compare them, or start from one in the Builder. My Collection, in the bar at the top, is every card I own.
          Hover any card for its image and price. Anything you mark as owned or build is saved in your own
          browser only. Tip: use <span className="font-medium">Open full screen</span> for more room.
        </p>
        <p>
          Card images and prices from{' '}
          <a href="https://scryfall.com" target="_blank" rel="noopener noreferrer"
             className="underline hover:text-gray-900 dark:hover:text-white">Scryfall</a>.
          Unofficial fan project, not affiliated with Wizards of the Coast.
        </p>
      </div>
    </div>
  )
}
