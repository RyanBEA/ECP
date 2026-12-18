import React, { useState, useMemo, useEffect, useRef } from 'react'
import { categories, tiers, calculateWallRsi, getWallPoints } from './data/ecpData'
import CategoryCard from './components/CategoryCard'
import WallBuilder from './components/WallBuilder'
import PointsCounter from './components/PointsCounter'
import PrintSummary from './components/PrintSummary'
import { CostTabFromPoints } from './components/cost/CostTab'
import CostErrorBoundary from './components/cost/CostErrorBoundary'
import { answer as answerHouse } from './costTab/houseAnswers'
import { loadCost, saveCost } from './costTab/costStorage'
import { DISCLAIMER, USAGE_NOTICE } from './data/disclaimer'
import { buildPrintEvent, sendPrintEvent } from './utils/printEvent'

const APP_VERSION = '1.2.3'
const APP_UPDATED = '2026-12-10'

const TABS = [
  { id: 'points', label: 'Points' },
  { id: 'cost', label: 'Cost' },
]

export default function App() {
  // Track dark mode - default to system preference
  const [darkMode, setDarkMode] = useState(() => {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  // Apply dark mode class to body element
  useEffect(() => {
    document.body.classList.toggle('dark', darkMode)
  }, [darkMode])

  // Track selected tier (default to Tier 2)
  const [selectedTierId, setSelectedTierId] = useState(2)
  const selectedTier = tiers.find(t => t.id === selectedTierId)

  // Track selected option index for each category
  const [selections, setSelections] = useState({})

  // Track wall builder selections separately
  const [wallSelection, setWallSelection] = useState({})

  // The Cost tab's answers: the house, the heat pump and the baseline compared with (nothing answered at first)
  // What the last visit kept (costStorage.js) is the start; a first visit, or storage that cannot be read, is nothing.
  const [kept] = useState(loadCost)
  const [costAnswers, setCostAnswers] = useState(kept.answers)
  // The builder's own prices, in the shape costHouse takes; Reset all empties it.
  const [ownPrices, setOwnPrices] = useState(kept.ownPrices)
  // Written on a change only, never on opening: a newer build's data that this one cannot read is left as it is.
  useEffect(() => {
    if (costAnswers === kept.answers && ownPrices === kept.ownPrices) return
    saveCost({ answers: costAnswers, ownPrices })
  }, [costAnswers, ownPrices])
  const handleCostAnswer = (field, value) => setCostAnswers(prev => answerHouse(prev, field, value))


  // Optional project details — blank on screen, printed on the summary
  const [projectInfo, setProjectInfo] = useState({ project: '', permit: '', applicant: '' })
  const handleProjectChange = (field) => (e) =>
    setProjectInfo(prev => ({ ...prev, [field]: e.target.value }))

  // Handle option selection for standard categories
  const handleSelect = (categoryId, optionIndex) => {
    const category = categories.find(c => c.id === categoryId)

    setSelections(prev => {
      const next = { ...prev }

      // If this category is in an exclusive group, clear other members
      if (category.exclusiveGroup) {
        categories
          .filter(c => c.exclusiveGroup === category.exclusiveGroup && c.id !== categoryId)
          .forEach(c => delete next[c.id])
      }

      // Set or clear the selection
      if (optionIndex === null) {
        delete next[categoryId]
      } else {
        next[categoryId] = optionIndex
      }

      return next
    })
  }

  // Calculate wall points from wall selection (either simple or builder mode)
  const wallPoints = useMemo(() => {
    const { simpleIndex } = wallSelection

    // Simple mode - direct option selection
    if (simpleIndex !== undefined && simpleIndex !== null) {
      const wallCategory = categories.find(c => c.id === 'aboveGroundWalls')
      return wallCategory.options[simpleIndex].points
    }

    // Builder mode - lookup from assembly
    const rsi = calculateWallRsi(wallSelection)
    return getWallPoints(rsi)
  }, [wallSelection])

  // Calculate total points
  const totalPoints = useMemo(() => {
    const categoryPoints = Object.entries(selections).reduce((sum, [categoryId, optionIndex]) => {
      const category = categories.find(c => c.id === categoryId)
      if (category && category.options && optionIndex !== null) {
        return sum + category.options[optionIndex].points
      }
      return sum
    }, 0)

    return categoryPoints + wallPoints
  }, [selections, wallPoints])

  // Check if a category is disabled (due to exclusive group)
  const isDisabled = (category) => {
    if (!category.exclusiveGroup) return false

    // Check if another category in the same group is selected
    return categories
      .filter(c => c.exclusiveGroup === category.exclusiveGroup && c.id !== category.id)
      .some(c => selections[c.id] !== undefined)
  }

  const targetPoints = selectedTier.points

  // Which tab shows. Both panels stay mounted; the other is hidden.
  const [activeTab, setActiveTab] = useState('points')
  const tabRefs = useRef({})
  // "What does this cost?" sits at the foot of the Points panel, which it hides: focus moves to the Cost panel and
  // the panel scrolls into view, once it is showing.
  const costPanelRef = useRef(null)
  const focusCostPanel = useRef(false)
  const openCost = () => { focusCostPanel.current = true; setActiveTab('cost') }
  useEffect(() => {
    if (!focusCostPanel.current || activeTab !== 'cost') return
    focusCostPanel.current = false
    costPanelRef.current?.focus()
    costPanelRef.current?.scrollIntoView?.({ block: 'start' })
  }, [activeTab])
  const handleTabKeyDown = (e) => {
    const i = TABS.findIndex(t => t.id === activeTab)
    let next = null
    if (e.key === 'ArrowRight') next = TABS[(i + 1) % TABS.length]
    else if (e.key === 'ArrowLeft') next = TABS[(i - 1 + TABS.length) % TABS.length]
    else if (e.key === 'Home') next = TABS[0]
    else if (e.key === 'End') next = TABS[TABS.length - 1]
    if (next) {
      e.preventDefault()
      setActiveTab(next.id)
      tabRefs.current[next.id]?.focus()
    }
  }

  return (
    <div className={`app ${darkMode ? 'dark' : ''}`}>
      <header className="app-header">
        <div className="header-logos">
          <a href="https://baselineenergy.ca/" target="_blank" rel="noopener noreferrer">
            <img
              src={darkMode ? '/logodarkmode.png' : '/logolightmode.png'}
              alt="BEA Logo"
              className="header-logo"
            />
          </a>
          <span className="logo-separator">×</span>
          <a href="https://buildingtozero.ca/" target="_blank" rel="noopener noreferrer">
            <img
              src={darkMode ? '/btzx-logo.svg' : '/btzx-logo-dark.svg'}
              alt="Building to Zero Exchange Logo"
              className="header-logo header-logo-btzx"
            />
          </a>
        </div>
        <div className="tier-selector">
          <span>NBC 2020</span>
          <select
            value={selectedTierId}
            onChange={e => setSelectedTierId(Number(e.target.value))}
          >
            {tiers.map(tier => (
              <option key={tier.id} value={tier.id}>
                {tier.label}
              </option>
            ))}
          </select>
          <span>Compliance</span>
        </div>
        <button
          className="dark-toggle"
          onClick={() => setDarkMode(!darkMode)}
        >
          {darkMode ? 'Light' : 'Dark'}
        </button>
        <PointsCounter total={totalPoints} target={targetPoints} />
      </header>

      <div className="tab-bar" role="tablist" aria-label="Calculator view">
        {TABS.map(tab => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${tab.id}-tab`}
            aria-selected={activeTab === tab.id}
            aria-controls={`${tab.id}-panel`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            ref={el => { tabRefs.current[tab.id] = el }}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={handleTabKeyDown}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        id="points-panel"
        className="tab-panel"
        role="tabpanel"
        aria-labelledby="points-tab"
        hidden={activeTab !== 'points'}
      >
      <section className="app-intro">
        <strong>Prescriptive {selectedTier.label} Compliance Calculator</strong>
        <p>
          Estimate how many energy conservation points your building design earns under NBC 2020
          Subsection 9.36.8 (Prescriptive Path) for Climate Zone 6. {selectedTier.label} requires
          a minimum of {selectedTier.points} points from Tables 9.36.8.4 through 9.36.8.10. To
          check a different tier, change it in the dropdown above. This tool makes several
          simplifying assumptions—discuss your {selectedTier.label} compliance strategy with your
          building official when applying for your building permit.
        </p>
      </section>

      <main className="categories-container">
        {categories.map(category => {
          // Render WallBuilder for wall category
          if (category.type === 'wallBuilder') {
            return (
              <WallBuilder
                key={category.id}
                selection={wallSelection}
                onSelect={setWallSelection}
              />
            )
          }

          // Render standard CategoryCard for other categories
          return (
            <CategoryCard
              key={category.id}
              category={category}
              selectedOption={selections[category.id] ?? null}
              onSelect={handleSelect}
              disabled={isDisabled(category)}
            />
          )
        })}
      </main>

      <footer className="app-footer">
        <div className="project-fields">
          <div className="category-header">
            <h2 className="category-name">Project Details</h2>
            <span className="category-metric">optional — printed on the summary</span>
          </div>
          <p className="category-description">{DISCLAIMER}</p>
          <div className="project-fields-row">
            <label>
              <span>Project / Address</span>
              <input
                type="text"
                value={projectInfo.project}
                onChange={handleProjectChange('project')}
              />
            </label>
            <label>
              <span>Permit Number</span>
              <input
                type="text"
                value={projectInfo.permit}
                onChange={handleProjectChange('permit')}
              />
            </label>
            <label>
              <span>Applicant</span>
              <input
                type="text"
                value={projectInfo.applicant}
                onChange={handleProjectChange('applicant')}
              />
            </label>
          </div>
        </div>
        <p>
          {totalPoints >= targetPoints
            ? `Target met! You have ${totalPoints.toFixed(1)} ECP.`
            : `Need ${(targetPoints - totalPoints).toFixed(1)} more points to reach ${selectedTier.label}.`
          }
        </p>
        <div className="footer-meta">
          <button
            className="print-button"
            onClick={() => {
              sendPrintEvent(buildPrintEvent({
                selections,
                wallSelection,
                wallPoints,
                totalPoints,
                selectedTier,
                appVersion: APP_VERSION,
              }))
              window.print()
            }}
            disabled={totalPoints === 0}
          >
            Save / Print
          </button>
        </div>
        <p className="usage-notice">{USAGE_NOTICE}</p>
      </footer>

      <p className="app-version">v{APP_VERSION} — Updated {APP_UPDATED}</p>

      <div className="cost-cta-row">
        <button type="button" className="cost-cta" onClick={openCost}>
          What does this cost?
        </button>
      </div>
      </div>

      <div
        id="cost-panel"
        ref={costPanelRef}
        tabIndex={-1}
        className="tab-panel cost-panel"
        role="tabpanel"
        aria-labelledby="cost-tab"
        hidden={activeTab !== 'cost'}
      >
        <CostErrorBoundary>
        <CostTabFromPoints answers={costAnswers} onAnswer={handleCostAnswer} active={activeTab === 'cost'} selections={selections} wallSelection={wallSelection}
          ownPrices={ownPrices} onOwnPricesChange={setOwnPrices} onResetOwnPrices={() => setOwnPrices([])} />
        </CostErrorBoundary>
      </div>

      <PrintSummary
        selections={selections}
        wallSelection={wallSelection}
        wallPoints={wallPoints}
        totalPoints={totalPoints}
        selectedTier={selectedTier}
        projectInfo={projectInfo}
      />
    </div>
  )
}
