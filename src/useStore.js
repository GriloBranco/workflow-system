import { useReducer, useEffect, useCallback } from 'react'

const STORAGE_KEY = 'flowstack-data'

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

const defaultProject = {
  id: 'demo-advocate',
  name: 'Advocate Pipeline',
  color: '#3B82F6',
  createdAt: new Date().toISOString(),
  nodes: [
    {
      id: 'n1',
      x: 100,
      y: 200,
      name: 'Teacher Signs Up',
      description: 'New teacher creates an account',
      color: '#3B82F6',
      metrics: [
        { label: 'Volume', value: '120/mo' },
        { label: 'Source', value: 'Organic + Paid' },
      ],
    },
    {
      id: 'n2',
      x: 420,
      y: 200,
      name: 'Completes Training',
      description: 'Finishes onboarding modules',
      color: '#3B82F6',
      metrics: [
        { label: 'Volume', value: '72/mo' },
        { label: 'Avg Time', value: '3 days' },
      ],
    },
    {
      id: 'n3',
      x: 740,
      y: 200,
      name: 'Gets Certified',
      description: 'Passes certification exam',
      color: '#10B981',
      metrics: [
        { label: 'Volume', value: '32/mo' },
        { label: 'Pass Rate', value: '89%' },
      ],
    },
    {
      id: 'n4',
      x: 1060,
      y: 200,
      name: 'Intro to Principal',
      description: 'Warm intro to school decision-maker',
      color: '#8B5CF6',
      metrics: [
        { label: 'Volume', value: '10/mo' },
        { label: 'Avg Time', value: '5 days' },
      ],
    },
    {
      id: 'n5',
      x: 1380,
      y: 200,
      name: 'School Converts',
      description: 'School signs a contract',
      color: '#F59E0B',
      metrics: [
        { label: 'Volume', value: '4/mo' },
        { label: 'Deal Size', value: '$2,400' },
      ],
    },
  ],
  connections: [
    { id: 'c1', fromNodeId: 'n1', toNodeId: 'n2', label: '~60%' },
    { id: 'c2', fromNodeId: 'n2', toNodeId: 'n3', label: '~45%' },
    { id: 'c3', fromNodeId: 'n3', toNodeId: 'n4', label: '~30%' },
    { id: 'c4', fromNodeId: 'n4', toNodeId: 'n5', label: '~15%' },
  ],
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed.projects && parsed.projects.length > 0) return parsed
    }
  } catch {
    // ignore
  }
  return {
    projects: [defaultProject],
    activeProjectId: defaultProject.id,
    selectedNodeId: null,
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function reducer(state, action) {
  switch (action.type) {
    case 'SELECT_PROJECT':
      return { ...state, activeProjectId: action.id, selectedNodeId: null }

    case 'CREATE_PROJECT': {
      const newProject = {
        id: generateId(),
        name: action.name || 'New Project',
        color: action.color || '#6B7280',
        createdAt: new Date().toISOString(),
        nodes: [],
        connections: [],
      }
      return {
        ...state,
        projects: [...state.projects, newProject],
        activeProjectId: newProject.id,
        selectedNodeId: null,
      }
    }

    case 'RENAME_PROJECT':
      return {
        ...state,
        projects: state.projects.map((p) =>
          p.id === action.id ? { ...p, name: action.name } : p
        ),
      }

    case 'DELETE_PROJECT': {
      const remaining = state.projects.filter((p) => p.id !== action.id)
      if (remaining.length === 0) {
        const fresh = {
          id: generateId(),
          name: 'New Project',
          color: '#6B7280',
          createdAt: new Date().toISOString(),
          nodes: [],
          connections: [],
        }
        return {
          ...state,
          projects: [fresh],
          activeProjectId: fresh.id,
          selectedNodeId: null,
        }
      }
      return {
        ...state,
        projects: remaining,
        activeProjectId:
          state.activeProjectId === action.id
            ? remaining[0].id
            : state.activeProjectId,
        selectedNodeId: null,
      }
    }

    case 'ADD_NODE': {
      const node = {
        id: generateId(),
        x: action.x || 200,
        y: action.y || 200,
        name: 'New Node',
        description: '',
        color: '#6B7280',
        metrics: [],
      }
      return {
        ...state,
        projects: state.projects.map((p) =>
          p.id === state.activeProjectId
            ? { ...p, nodes: [...p.nodes, node] }
            : p
        ),
        selectedNodeId: node.id,
      }
    }

    case 'UPDATE_NODE':
      return {
        ...state,
        projects: state.projects.map((p) =>
          p.id === state.activeProjectId
            ? {
                ...p,
                nodes: p.nodes.map((n) =>
                  n.id === action.nodeId ? { ...n, ...action.updates } : n
                ),
              }
            : p
        ),
      }

    case 'MOVE_NODE':
      return {
        ...state,
        projects: state.projects.map((p) =>
          p.id === state.activeProjectId
            ? {
                ...p,
                nodes: p.nodes.map((n) =>
                  n.id === action.nodeId
                    ? { ...n, x: action.x, y: action.y }
                    : n
                ),
              }
            : p
        ),
      }

    case 'DELETE_NODE':
      return {
        ...state,
        projects: state.projects.map((p) =>
          p.id === state.activeProjectId
            ? {
                ...p,
                nodes: p.nodes.filter((n) => n.id !== action.nodeId),
                connections: p.connections.filter(
                  (c) =>
                    c.fromNodeId !== action.nodeId &&
                    c.toNodeId !== action.nodeId
                ),
              }
            : p
        ),
        selectedNodeId:
          state.selectedNodeId === action.nodeId
            ? null
            : state.selectedNodeId,
      }

    case 'SELECT_NODE':
      return { ...state, selectedNodeId: action.nodeId }

    case 'DESELECT_NODE':
      return { ...state, selectedNodeId: null }

    case 'ADD_CONNECTION': {
      const project = state.projects.find(
        (p) => p.id === state.activeProjectId
      )
      const exists = project?.connections.some(
        (c) =>
          c.fromNodeId === action.fromNodeId && c.toNodeId === action.toNodeId
      )
      if (exists || action.fromNodeId === action.toNodeId) return state
      const conn = {
        id: generateId(),
        fromNodeId: action.fromNodeId,
        toNodeId: action.toNodeId,
        label: '',
      }
      return {
        ...state,
        projects: state.projects.map((p) =>
          p.id === state.activeProjectId
            ? { ...p, connections: [...p.connections, conn] }
            : p
        ),
      }
    }

    case 'UPDATE_CONNECTION':
      return {
        ...state,
        projects: state.projects.map((p) =>
          p.id === state.activeProjectId
            ? {
                ...p,
                connections: p.connections.map((c) =>
                  c.id === action.connectionId
                    ? { ...c, ...action.updates }
                    : c
                ),
              }
            : p
        ),
      }

    case 'DELETE_CONNECTION':
      return {
        ...state,
        projects: state.projects.map((p) =>
          p.id === state.activeProjectId
            ? {
                ...p,
                connections: p.connections.filter(
                  (c) => c.id !== action.connectionId
                ),
              }
            : p
        ),
      }

    default:
      return state
  }
}

export function useStore() {
  const [state, dispatch] = useReducer(reducer, null, loadState)

  useEffect(() => {
    saveState(state)
  }, [state])

  const activeProject = state.projects.find(
    (p) => p.id === state.activeProjectId
  )

  const selectedNode = activeProject?.nodes.find(
    (n) => n.id === state.selectedNodeId
  )

  return {
    state,
    dispatch,
    activeProject,
    selectedNode,
  }
}
