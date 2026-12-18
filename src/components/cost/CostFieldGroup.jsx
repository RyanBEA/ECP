import React from 'react'

// The Cost tab's numbered box. It renders FieldGroup's markup and classes plus an optional aside (the "3 of 5" counter), an optional titleTip (a (?) right after the title, outside it)
// and className; it exists because FieldGroup is Points-side and must stay exactly as on main.
export default function CostFieldGroup({ number, title, aside, titleTip, className, children }) {
  return (
    <div className={`field-group${className ? ` ${className}` : ''}`}>
      <div className="field-group-head">
        <div className="field-group-num">{number}</div>
        <div className="field-group-title">{title}</div>
        {titleTip}
        {aside != null && <div className="field-group-aside">{aside}</div>}
      </div>
      {children}
    </div>
  )
}
