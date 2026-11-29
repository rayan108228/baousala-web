import { Component } from 'react'
import { RotateCcw, House } from 'lucide-react'
import i18n from '../i18n'
import CompassLogo from './CompassLogo'

/** If a page crashes, show a friendly message instead of a blank screen. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error('[Baousala] page error:', error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    const t = i18n.t.bind(i18n)
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="mx-auto w-20 animate-[spin_6s_linear_infinite]"><CompassLogo size="100%" angle={135} /></div>
        <h1 className="mt-6 text-2xl font-bold text-ink">{t('errors.title')}</h1>
        <p className="mt-2 text-slate">{t('errors.body')}</p>
        <div className="mt-6 flex justify-center gap-2">
          <button type="button" onClick={() => window.location.reload()} className="flex items-center gap-2 rounded-xl bg-aui-green px-4 py-2.5 font-semibold text-white">
            <RotateCcw size={16} />{t('errors.reload')}
          </button>
          <a href="/home" className="flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 font-semibold text-slate">
            <House size={16} />{t('nav.home')}
          </a>
        </div>
      </div>
    )
  }
}
