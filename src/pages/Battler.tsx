import { ExternalLink, Swords } from 'lucide-react'

// The MTG Battler is a self-contained Vite app (Desktop/Dev Projects/mtg-battler, `npm run build`),
// copied into /public/battler-app with relative paths. Like Mana Vault it lives at a different
// path from this /battler route, so a refresh lands on this page. It reads the decks live from
// Mana Vault's record at /deckbook-app/decks.json, so deck edits there show up without
// rebuilding the battler. Card images come from Scryfall's CDN.
declare const __BUILD_ID__: string
// ?v= changes on every deploy, so the browser fetches the new battler instead of a cached copy.
const APP_URL = `${import.meta.env.BASE_URL}battler-app/index.html?v=${__BUILD_ID__}`

export default function Battler() {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl flex items-center justify-center bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300">
            <Swords size={28} />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">MTG Battler</h1>
            <p className="text-gray-500 dark:text-gray-400">
              Play my Commander decks against each other or against a bot, on a full rules engine.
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
          title="MTG Battler"
          className="w-full h-[82vh] block border-0"
          loading="lazy"
        />
      </div>

      <div className="text-sm text-gray-500 dark:text-gray-400 space-y-2">
        <p>
          Pick a deck and who plays each seat (you, a friend at the same screen, or the bot), then play a full game of
          Commander. Glowing cards can be played; Undo (Ctrl+Z) takes back your last move. The decks are my current
          lists from Mana Vault. Tip: use <span className="font-medium">Open full screen</span> for more room.
        </p>
        <p>
          Card images from{' '}
          <a href="https://scryfall.com" target="_blank" rel="noopener noreferrer"
             className="underline hover:text-gray-900 dark:hover:text-white">Scryfall</a>.
          Unofficial fan project, not affiliated with Wizards of the Coast.
        </p>
      </div>
    </div>
  )
}
