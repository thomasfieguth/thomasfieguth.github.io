/**
 * home.js
 *
 * Text content of the Home page. Kept as data (rather than inline JSX) so
 * scripts/prerender.mjs can also write it into the static HTML that
 * search engines and link previews read.
 */

export const highlights = [
  'Robotics & Mechatronics Engineer at Werkr Tractors, building guidance for an autonomous electric tractor',
  'Winner of the N.S. Robertson Foundation Capstone Design Award',
  'BASc Systems Design Engineering, University of Waterloo, 2026 · Graduated with Dean\'s Honours',
]

// Teaser row of headline skills under the name in the intro. The fuller
// list, with examples, is skillCards below.
export const skills = [
  'C++', 'Python', 'ROS2', 'Qt', 'Sensor Fusion',
  'CAD', 'Onshape / FeatureScript', 'CNC Machining', 'Welding', 'Fabrication',
]

// The Key Skills section after the About columns. Each card pairs a core
// skill with one line of proof and links to the project section that shows
// it (a path may end in #<section id>; ScrollToHash.jsx scrolls to it).
//   title  string    — the skill
//   tools  string[]  — tools / techniques, shown as a small line above the title
//   proof  string    — one sentence on where it was used
//   link   {label, to}
export const skillCards = [
  {
    title: 'Autonomous Guidance',
    tools: ['ROS2', 'C++', 'Nav2'],
    proof: 'Designed the tractor\'s guidance stack: a mission state machine, a speed-profiled planner and a Stanley path tracker.',
    link: { label: 'Tractor Guidance', to: '/experience/werkr#werkr-project-1' },
  },
  {
    title: 'Sensor Fusion',
    tools: ['EKF', 'Python', 'rosbag'],
    proof: 'Tuned the EKF fusing GPS, heading and wheel odometry, with Python tooling that traced 3 estimator faults in field logs.',
    link: { label: 'Position Estimation', to: '/experience/werkr#werkr-project-2' },
  },
  {
    title: 'Point Clouds & Depth Sensing',
    tools: ['Python', 'ICP'],
    proof: 'Helped build the pipeline that zeroes a depth camera against a CAD model and projects a live depth map onto wood.',
    link: { label: 'Capstone: ICP Zeroing', to: '/projects/capstone#capstone-icp' },
  },
  {
    title: 'Operator Interfaces',
    tools: ['Qt', 'Kotlin'],
    proof: 'Built the Qt interface used to drive and monitor the autonomous tractor, plus 3 Qt UI iterations for my capstone.',
    link: { label: 'Operator Interface', to: '/experience/werkr#werkr-project-3' },
  },
  {
    title: 'CAD & Prototyping',
    tools: ['SolidWorks', 'Onshape', 'Iterative Design'],
    proof: 'Owned all capstone CAD and fabrication: 3 frame prototypes and 5 camera-projector mount designs.',
    link: { label: 'Capstone: Mechanical', to: '/projects/capstone#capstone-mech' },
  },
  {
    title: 'Custom CAD Tools',
    tools: ['FeatureScript', 'Computational Geometry'],
    proof: 'Wrote an Onshape feature that turns elevation data into nested, self-supporting CNC contour layers.',
    link: { label: 'Topography Map', to: '/projects/woodworking#topography' },
  },
  {
    title: 'CNC & Machining',
    tools: ['CNC Mill & Lathe', 'Machining', 'Woodworking'],
    proof: 'Programmed CNC machines and machined motor casings, fixtures and test hardware for electric motor development.',
    link: { label: 'Machining at ASI', to: '/experience/asi#accelerated-project-1' },
  },
  {
    title: 'Welding & Metalwork',
    tools: ['Welding', 'Heat Treating', 'Structural Design'],
    proof: 'Built a load-bearing 1/4" steel skeleton for a 10 lb Stormbreaker replica, then welded and heat-treated it.',
    link: { label: 'Stormbreaker Axe', to: '/projects/other#stormbreaker' },
  },
]

// Shown as one "Also:" line under the cards.
export const otherSkills = [
  'Git', 'Soldering', 'Manufacturing', 'Troubleshooting',
  'Data Analysis', 'Hydraulic Analysis', 'Cost Estimation', 'Site Inspection',
  'Professional Report Writing',
]

export const languages = 'English & German (fluent) · French (immersion)'

// The section under the intro, rendered as side-by-side columns (stacked on
// narrow screens): who I am, how I work, and what I want next. The projects
// and jobs themselves are already shown above it, so they aren't repeated here.
export const aboutSections = [
  {
    heading: 'About Me',
    paragraphs: [
      'I\'m a Systems Design Engineering graduate from the University of Waterloo, now building guidance for an autonomous ' +
      'electric tractor at Werkr Tractors. My six co-op terms took me through a machine shop, an engineering consultancy and a ' +
      'robotics startup, so I\'m at home moving between CAD, the shop floor and code.',
    ],
  },
  {
    heading: 'How I Work',
    paragraphs: [
      'I work by building something quickly, testing it on real hardware, and iterating. The tractor\'s position estimate went through ' +
      'five rounds of tuning, each driven by logged field data, and my capstone rig went through three prototypes and five camera-holder ' +
      'designs, each fixing what testing exposed in the one before.',
    ],
  },
  {
    heading: 'What I\'m Looking For',
    paragraphs: [
      'I want to keep owning systems end to end, from CAD to field test, in R&D and prototyping work that mixes hardware and ' +
      'software and gets me into the lab, shop or field.',
      'I\'m based in Waterloo, ON and open to relocating, including to German-speaking countries.',
    ],
  },
]
