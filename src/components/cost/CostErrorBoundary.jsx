import React from 'react'

// Keeps an error in costing from reaching the Points tab: the Cost panel shows a neutral line instead.
export default class CostErrorBoundary extends React.Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error) { console.error('Cost tab error:', error) }
  render() {
    if (this.state.error) return <p className="cost-error">The cost comparison could not be shown. Your points are not affected.</p>
    return this.props.children
  }
}
