import { useReducer, useEffect } from 'react'

const STORAGE_KEY = 'workflow-system-data'
const OLD_STORAGE_KEY = 'flowstack-data'

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

export const BUILTIN_TYPES = {
  trigger:  { icon: '\u26A1', color: '#f59e0b', label: 'Trigger' },
  step:     { icon: '\u25B8', color: '#787774', label: 'Step' },
  decision: { icon: '\u25C6', color: '#d97706', label: 'IF' },
  project:  { icon: '\u25A4', color: '#059669', label: 'Project' },
}

export function getTypeConfig(nodeType, customTypes = []) {
  if (BUILTIN_TYPES[nodeType]) return BUILTIN_TYPES[nodeType]
  const ct = customTypes.find(t => t.id === nodeType)
  if (ct) return { icon: ct.icon || '\u2726', color: ct.color || '#6366f1', label: ct.name }
  return { icon: '\u2022', color: '#787774', label: nodeType }
}

export const METRIC_LABELS = ['Volume', 'Source', 'Conversion Rate', 'Owner', 'Status', 'Cost']

export function getMetricIcon(label) {
  const l = (label || '').toLowerCase()
  if (l.includes('volume'))     return '\u2261'
  if (l.includes('source'))     return '\u2197'
  if (l.includes('rate') || l.includes('cvr') || l.includes('conversion')) return '%'
  if (l.includes('time') || l.includes('delay'))  return '\u25F7'
  if (l.includes('owner'))      return '\u25C9'
  if (l.includes('status'))     return '\u25C6'
  if (l.includes('cost') || l.includes('price') || l.includes('revenue') || l.includes('deal')) return '$'
  return '\u2022'
}

export function formatMetricValue(label, value) {
  if (!value) return value
  const l = (label || '').toLowerCase()
  if (l.includes('cost') || l.includes('price') || l.includes('revenue') || l.includes('deal')) {
    return value.toString().startsWith('$') ? value : `$${value}`
  }
  return value
}

const defaultProject = {
  id: 'demo-advocate',
  name: 'Advocate Pipeline',
  color: '#2383e2',
  createdAt: new Date().toISOString(),
  nodes: [
    { id: 'n1', x: 100, y: 250, name: 'Teacher Signs Up', description: 'New teacher creates an account', nodeType: 'step', metrics: [{ label: 'Volume', value: '120/mo' }, { label: 'Source', value: 'Organic + Paid' }], tool: null, projectId: null },
    { id: 'n2', x: 420, y: 250, name: 'Completes Training', description: 'Finishes onboarding modules', nodeType: 'step', metrics: [{ label: 'Volume', value: '72/mo' }], tool: null, projectId: null },
    { id: 'n3', x: 740, y: 250, name: 'Gets Certified', description: 'Passes certification exam', nodeType: 'step', metrics: [{ label: 'Volume', value: '32/mo' }], tool: null, projectId: null },
    { id: 'n4', x: 1060, y: 250, name: 'Intro to Principal', description: 'Warm intro to school decision-maker', nodeType: 'step', metrics: [{ label: 'Volume', value: '10/mo' }], tool: null, projectId: null },
    { id: 'n5', x: 1380, y: 250, name: 'School Converts', description: 'School signs a contract', nodeType: 'step', metrics: [{ label: 'Volume', value: '4/mo' }, { label: 'Cost', value: '2400' }], tool: null, projectId: null },
  ],
  connections: [
    { id: 'c1', fromNodeId: 'n1', toNodeId: 'n2', fromPort: 'output', cvr: '60', delay: '', label: '' },
    { id: 'c2', fromNodeId: 'n2', toNodeId: 'n3', fromPort: 'output', cvr: '44', delay: '', label: '' },
    { id: 'c3', fromNodeId: 'n3', toNodeId: 'n4', fromPort: 'output', cvr: '31', delay: '', label: '' },
    { id: 'c4', fromNodeId: 'n4', toNodeId: 'n5', fromPort: 'output', cvr: '40', delay: '', label: '' },
  ],
}

function migrateState(parsed) {
  return {
    projects: parsed.projects.map(p => ({
      ...p,
      nodes: (p.nodes || []).map(n => ({ nodeType: 'step', tool: null, projectId: null, ...n })),
      connections: (p.connections || []).map(c => {
        const base = { fromPort: 'output', cvr: '', delay: '', label: '', ...c }
        // Migrate old connectionType format
        if (c.connectionType === 'cvr' && !c.cvr && c.label) { base.cvr = c.label.replace(/[%~]/g, '').trim(); base.label = '' }
        if (c.connectionType === 'delay' && !c.delay && c.label) { base.delay = c.label; base.label = '' }
        return base
      }),
    })),
    activeProjectId: parsed.activeProjectId,
    selectedNodeIds: [],
    nodeModels: parsed.nodeModels || [],
    customNodeTypes: parsed.customNodeTypes || [],
    usedTools: parsed.usedTools || [],
    navigationStack: [],
  }
}

function loadState() {
  try {
    let raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) raw = localStorage.getItem(OLD_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed.projects?.length > 0) return migrateState(parsed)
    }
  } catch { /* ignore */ }
  return { projects: [defaultProject], activeProjectId: defaultProject.id, selectedNodeIds: [], nodeModels: [], customNodeTypes: [], usedTools: [], navigationStack: [] }
}

function saveState(state) {
  const { selectedNodeIds, navigationStack, ...rest } = state
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rest))
}

function reducer(state, action) {
  switch (action.type) {
    case 'SELECT_PROJECT':
      return { ...state, activeProjectId: action.id, selectedNodeIds: [], navigationStack: [] }

    case 'CREATE_PROJECT': {
      const p = { id: generateId(), name: action.name || 'New Project', color: '#2383e2', createdAt: new Date().toISOString(), nodes: [], connections: [] }
      return { ...state, projects: [...state.projects, p], activeProjectId: p.id, selectedNodeIds: [], navigationStack: [] }
    }

    case 'RENAME_PROJECT':
      return { ...state, projects: state.projects.map(p => p.id === action.id ? { ...p, name: action.name } : p) }

    case 'DELETE_PROJECT': {
      const remaining = state.projects.filter(p => p.id !== action.id)
      if (remaining.length === 0) {
        const fresh = { id: generateId(), name: 'New Project', color: '#2383e2', createdAt: new Date().toISOString(), nodes: [], connections: [] }
        return { ...state, projects: [fresh], activeProjectId: fresh.id, selectedNodeIds: [] }
      }
      return { ...state, projects: remaining, activeProjectId: state.activeProjectId === action.id ? remaining[0].id : state.activeProjectId, selectedNodeIds: [] }
    }

    case 'ADD_NODE': {
      const node = {
        id: generateId(), x: action.x ?? 200, y: action.y ?? 200,
        name: action.name || (action.nodeType === 'decision' ? 'Condition?' : action.nodeType === 'trigger' ? 'Trigger' : action.nodeType === 'project' ? 'Sub-project' : 'New Node'),
        description: action.description || '', nodeType: action.nodeType || 'step',
        metrics: action.metrics ? action.metrics.map(m => ({ ...m })) : [],
        tool: action.tool || null, projectId: action.projectId || null,
      }
      return {
        ...state,
        projects: state.projects.map(p => p.id === state.activeProjectId ? { ...p, nodes: [...p.nodes, node] } : p),
        selectedNodeIds: [node.id],
      }
    }

    case 'ADD_NODE_AND_CONNECT': {
      const nodeId = generateId()
      const node = { id: nodeId, x: action.x ?? 200, y: action.y ?? 200, name: 'New Node', description: '', nodeType: 'step', metrics: [], tool: null, projectId: null }
      const conn = { id: generateId(), fromNodeId: action.fromNodeId, toNodeId: nodeId, fromPort: action.fromPort || 'output', cvr: '', delay: '', label: '' }
      return {
        ...state,
        projects: state.projects.map(p => p.id === state.activeProjectId ? { ...p, nodes: [...p.nodes, node], connections: [...p.connections, conn] } : p),
        selectedNodeIds: [nodeId],
      }
    }

    case 'UPDATE_NODE':
      return { ...state, projects: state.projects.map(p => p.id === state.activeProjectId ? { ...p, nodes: p.nodes.map(n => n.id === action.nodeId ? { ...n, ...action.updates } : n) } : p) }

    case 'MOVE_NODE':
      return { ...state, projects: state.projects.map(p => p.id === state.activeProjectId ? { ...p, nodes: p.nodes.map(n => n.id === action.nodeId ? { ...n, x: action.x, y: action.y } : n) } : p) }

    case 'MOVE_NODES': {
      const moves = action.moves // [{ nodeId, x, y }]
      return { ...state, projects: state.projects.map(p => p.id === state.activeProjectId ? { ...p, nodes: p.nodes.map(n => { const m = moves.find(mv => mv.nodeId === n.id); return m ? { ...n, x: m.x, y: m.y } : n }) } : p) }
    }

    case 'DELETE_NODE':
      return {
        ...state,
        projects: state.projects.map(p => p.id === state.activeProjectId ? { ...p, nodes: p.nodes.filter(n => n.id !== action.nodeId), connections: p.connections.filter(c => c.fromNodeId !== action.nodeId && c.toNodeId !== action.nodeId) } : p),
        selectedNodeIds: state.selectedNodeIds.filter(id => id !== action.nodeId),
      }

    case 'DELETE_NODES': {
      const ids = new Set(action.nodeIds)
      return {
        ...state,
        projects: state.projects.map(p => p.id === state.activeProjectId ? { ...p, nodes: p.nodes.filter(n => !ids.has(n.id)), connections: p.connections.filter(c => !ids.has(c.fromNodeId) && !ids.has(c.toNodeId)) } : p),
        selectedNodeIds: [],
      }
    }

    case 'SELECT_NODE':
      return { ...state, selectedNodeIds: [action.nodeId] }

    case 'SELECT_NODES':
      return { ...state, selectedNodeIds: action.nodeIds }

    case 'DESELECT_NODE':
      return { ...state, selectedNodeIds: [] }

    case 'ADD_CONNECTION': {
      const project = state.projects.find(p => p.id === state.activeProjectId)
      if (!project) return state
      const exists = project.connections.some(c => c.fromNodeId === action.fromNodeId && c.toNodeId === action.toNodeId && c.fromPort === (action.fromPort || 'output'))
      if (exists || action.fromNodeId === action.toNodeId) return state
      const conn = { id: generateId(), fromNodeId: action.fromNodeId, toNodeId: action.toNodeId, fromPort: action.fromPort || 'output', cvr: '', delay: '', label: '' }
      return { ...state, projects: state.projects.map(p => p.id === state.activeProjectId ? { ...p, connections: [...p.connections, conn] } : p) }
    }

    case 'UPDATE_CONNECTION':
      return { ...state, projects: state.projects.map(p => p.id === state.activeProjectId ? { ...p, connections: p.connections.map(c => c.id === action.connectionId ? { ...c, ...action.updates } : c) } : p) }

    case 'DELETE_CONNECTION':
      return { ...state, projects: state.projects.map(p => p.id === state.activeProjectId ? { ...p, connections: p.connections.filter(c => c.id !== action.connectionId) } : p) }

    case 'SAVE_NODE_MODEL': {
      const node = state.projects.find(p => p.id === state.activeProjectId)?.nodes.find(n => n.id === action.nodeId)
      if (!node) return state
      return { ...state, nodeModels: [...state.nodeModels, { id: generateId(), name: node.name, description: node.description, nodeType: node.nodeType, metrics: node.metrics.map(m => ({ label: m.label, value: '' })), tool: node.tool }] }
    }

    case 'DELETE_NODE_MODEL':
      return { ...state, nodeModels: state.nodeModels.filter(m => m.id !== action.modelId) }

    case 'ADD_CUSTOM_TYPE': {
      const ct = { id: generateId(), name: action.name || 'Custom Type', icon: action.icon || '\u2726', color: action.color || '#6366f1' }
      return { ...state, customNodeTypes: [...state.customNodeTypes, ct] }
    }

    case 'DELETE_CUSTOM_TYPE':
      return { ...state, customNodeTypes: state.customNodeTypes.filter(t => t.id !== action.typeId) }

    case 'REMEMBER_TOOL': {
      if (!action.tool || state.usedTools.includes(action.tool)) return state
      return { ...state, usedTools: [...state.usedTools, action.tool].slice(-20) }
    }

    case 'ENTER_PROJECT_NODE':
      return { ...state, navigationStack: [...state.navigationStack, state.activeProjectId], activeProjectId: action.projectId, selectedNodeIds: [] }

    case 'EXIT_PROJECT_NODE': {
      if (state.navigationStack.length === 0) return state
      return { ...state, navigationStack: state.navigationStack.slice(0, -1), activeProjectId: state.navigationStack[state.navigationStack.length - 1], selectedNodeIds: [] }
    }

    default: return state
  }
}

const SKIP_HISTORY = new Set(['SELECT_PROJECT', 'SELECT_NODE', 'SELECT_NODES', 'DESELECT_NODE', 'ENTER_PROJECT_NODE', 'EXIT_PROJECT_NODE'])

function withUndo(baseReducer) {
  return function (state, action) {
    if (action.type === 'UNDO') {
      if (state.past.length === 0) return state
      const prev = state.past[state.past.length - 1]
      return { past: state.past.slice(0, -1), present: { ...prev, selectedNodeIds: state.present.selectedNodeIds, navigationStack: state.present.navigationStack }, future: [state.present, ...state.future.slice(0, 50)] }
    }
    if (action.type === 'REDO') {
      if (state.future.length === 0) return state
      const next = state.future[0]
      return { past: [...state.past, state.present], present: { ...next, selectedNodeIds: state.present.selectedNodeIds, navigationStack: state.present.navigationStack }, future: state.future.slice(1) }
    }
    const newPresent = baseReducer(state.present, action)
    if (newPresent === state.present) return state
    if (SKIP_HISTORY.has(action.type)) return { ...state, present: newPresent }
    if ((action.type === 'MOVE_NODE' || action.type === 'MOVE_NODES') && !action.isStart) return { ...state, present: newPresent }
    return { past: [...state.past.slice(-50), state.present], present: newPresent, future: [] }
  }
}

export function useStore() {
  const [hs, dispatch] = useReducer(withUndo(reducer), null, () => ({ past: [], present: loadState(), future: [] }))
  const state = hs.present
  useEffect(() => { saveState(state) }, [state])
  const activeProject = state.projects.find(p => p.id === state.activeProjectId)
  const selectedNode = state.selectedNodeIds.length === 1 ? activeProject?.nodes.find(n => n.id === state.selectedNodeIds[0]) : null
  return { state, dispatch, activeProject, selectedNode, canUndo: hs.past.length > 0, canRedo: hs.future.length > 0 }
}

export function exportProjectAsMarkdown(project, allProjects) {
  if (!project) return ''
  let md = `# ${project.name}\n\n`
  if (project.nodes.length > 0) {
    md += `## Nodes\n\n`
    project.nodes.forEach((n, i) => {
      md += `### ${i + 1}. ${n.name}\n`
      if (n.description) md += `- ${n.description}\n`
      if (n.tool) md += `- Tool: ${n.tool}\n`
      n.metrics.forEach(m => { md += `- ${m.label}: ${formatMetricValue(m.label, m.value)}\n` })
      md += '\n'
    })
  }
  if (project.connections.length > 0) {
    md += `## Connections\n\n`
    project.connections.forEach(c => {
      const from = project.nodes.find(n => n.id === c.fromNodeId), to = project.nodes.find(n => n.id === c.toNodeId)
      const parts = []; if (c.cvr) parts.push(c.cvr + '%'); if (c.delay) parts.push(c.delay); if (c.label) parts.push(c.label)
      if (from && to) md += `- ${from.name} \u2192 ${to.name}${parts.length ? ` (${parts.join(' \u00B7 ')})` : ''}\n`
    })
  }
  return md
}

export function extractNumeric(str) {
  if (!str) return null
  const m = str.match(/[\d,.]+/)
  return m ? parseFloat(m[0].replace(/,/g, '')) : null
}
