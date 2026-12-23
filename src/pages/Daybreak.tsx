import { Link } from 'react-router-dom'
import { ArrowRight, ExternalLink, Network, Sunrise } from 'lucide-react'

// The web version of Daybreak is a self-contained app in /public/daybreak-app (a copy of the
// desktop UI plus web-api.js, which reads news JSON that a scheduled job publishes to the
// daybreak-data repo). Deliberately a different path from this /daybreak route, so a direct
// load or refresh lands on this page rather than the static app index.
declare const __BUILD_ID__: string
// ?v= changes on every deploy so browsers fetch the new copy instead of a cached one.
const APP_URL = `${import.meta.env.BASE_URL}daybreak-app/index.html?v=${__BUILD_ID__}`

const SHOTS = [
  {
    file: 'home.webp',
    title: 'The front page',
    caption: 'Every story tagged with its source\'s lean, filterable by bias, topic, and source. The bar up top is the spectrum of today\'s coverage.',
  },
  {
    file: 'blindspots.webp',
    title: 'Blindspots',
    caption: 'Stories one side of the spectrum is covering and the other is ignoring.',
  },
  {
    file: 'diet.webp',
    title: 'My Diet',
    caption: 'A weekly balance score for what you actually read, not just what you scroll past.',
  },
  {
    file: 'hot.webp',
    title: 'Hot',
    caption: 'The most-covered stories right now, minus everything you\'ve already read.',
  },
  {
    file: 'markets.webp',
    title: 'Markets',
    caption: 'Delayed quotes, sparklines, and movers. No account, no API key.',
  },
]

function Gallery() {
  const base = `${import.meta.env.BASE_URL}daybreak/`
  const [hero, ...rest] = SHOTS
  return (
    <div className="max-w-5xl mx-auto space-y-10 text-left">
      <figure>
        <a href={`${base}${hero.file}`} target="_blank" rel="noopener noreferrer">
          <img
            src={`${base}${hero.file}`}
            alt={`Daybreak: ${hero.title}`}
            className="w-full rounded-xl border border-gray-200 dark:border-gray-700 shadow-lg hover:shadow-xl transition-shadow"
          />
        </a>
        <figcaption className="mt-3 text-sm text-gray-500 dark:text-gray-400 text-center">
          <span className="font-semibold text-gray-700 dark:text-gray-200">{hero.title}.</span>{' '}
          {hero.caption}
        </figcaption>
      </figure>
      <div className="grid sm:grid-cols-2 gap-8">
        {rest.map((s) => (
          <figure key={s.file}>
            <a href={`${base}${s.file}`} target="_blank" rel="noopener noreferrer">
              <img
                src={`${base}${s.file}`}
                alt={`Daybreak: ${s.title}`}
                loading="lazy"
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 shadow-md hover:shadow-lg transition-shadow"
              />
            </a>
            <figcaption className="mt-3 text-sm text-gray-500 dark:text-gray-400">
              <span className="font-semibold text-gray-700 dark:text-gray-200">{s.title}.</span>{' '}
              {s.caption}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}

export default function Daybreak() {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl flex items-center justify-center bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400">
            <Sunrise size={28} />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Daybreak</h1>
            <p className="text-gray-500 dark:text-gray-400">
              A calm news reader that shows every story from the whole political spectrum.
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

      <div className="rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm bg-[#14171D]">
        <iframe
          src={APP_URL}
          title="Daybreak news reader"
          className="w-full h-[82vh] block border-0"
          style={{ colorScheme: 'dark' }}
          loading="lazy"
        />
      </div>

      <p className="text-sm text-gray-500 dark:text-gray-400">
        Headlines refresh about every 30 minutes. What you read, save and your Balance score stay in
        your own browser only. Tip: use <span className="font-medium">Open full screen</span> for more room.
        Headlines and short summaries link to the original publishers.
      </p>

      <div className="py-10 space-y-14">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Prefer a desktop app?</h2>
          <p className="text-lg text-gray-600 dark:text-gray-300">
            The Windows version reads ~800 articles a day from ~45 sources, shows the full article
            text in-app, tracks live markets, and keeps everything on your device. No ads, no account,
            no tracking.
          </p>
          <p className="text-gray-500 dark:text-gray-400">
            Free, no install. Unzip and run. If Windows shows a SmartScreen warning, click "More info"
            then "Run anyway" (it's unsigned, not unsafe).
          </p>
          <div className="flex justify-center gap-4 flex-wrap">
            <a
              href={`${import.meta.env.BASE_URL}Daybreak.zip`}
              download
              className="inline-block px-6 py-3 bg-orange-600 dark:bg-orange-500 text-white rounded-lg font-medium hover:bg-orange-700 dark:hover:bg-orange-600 transition-colors"
            >
              Download for Windows (28 MB)
            </a>
            <a
              href="https://github.com/Ragnr99/daily-news"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block px-6 py-3 bg-gray-800 dark:bg-gray-700 text-white rounded-lg font-medium hover:bg-gray-900 dark:hover:bg-gray-600 transition-colors"
            >
              View the code
            </a>
          </div>
          <Link
            to="/daybreak/clustering"
            className="inline-flex items-center gap-2 text-orange-600 dark:text-orange-400 font-medium hover:underline"
          >
            <Network size={18} />
            How it finds blindspots without AI
            <ArrowRight size={16} />
          </Link>
        </div>
        <Gallery />
      </div>
    </div>
  )
}
