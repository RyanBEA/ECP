// Inline icons for the Cost tab: hidden from assistive tech, sized to the text, coloured by `currentColor`.
const base = { 'aria-hidden': 'true', focusable: 'false', width: '1em', height: '1em', fill: 'none', stroke: 'currentColor' }

export const Pencil = (props) => (
  <svg {...base} viewBox="0 0 16 16" {...props}>
    <path d="M11.3 2l2.7 2.7-8.2 8.2-3.5.8.8-3.5z" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
)

export const Chevron = ({ open, ...props }) => (
  <svg {...base} viewBox="0 0 16 16" {...props} style={{ transform: open ? 'rotate(90deg)' : undefined, ...props.style }}>
    <path d="M6 3.5l4.5 4.5L6 12.5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const Clock = (props) => (
  <svg {...base} viewBox="0 0 34 34" {...props}>
    <circle cx="17" cy="17" r="14.5" strokeWidth="2.2" />
    <path d="M17 9.5V17l5 3.2" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const Info = (props) => (
  <svg {...base} viewBox="0 0 16 16" {...props}>
    <circle cx="8" cy="8" r="6.6" strokeWidth="1.5" />
    <path d="M8 7.2v4M8 4.6v.4" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
)

export const ChartDots = (props) => (
  <svg {...base} viewBox="0 0 40 40" {...props}>
    <rect x="3" y="6" width="34" height="28" rx="4" strokeWidth="2" strokeDasharray="4 3" />
    <path d="M11 27V21M18 27V16M25 27v-8M32 27v-4" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
)

export const Check = (props) => (
  <svg {...base} viewBox="0 0 12 12" {...props}>
    <path d="M2.2 6.3l2.5 2.4 5-5.4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
