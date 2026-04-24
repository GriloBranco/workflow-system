import { useState, useRef, useCallback } from 'react'
import { BUILTIN_TYPES, getTypeConfig, METRIC_LABELS } from '../useStore'
import { dropHandledAt } from './Canvas'

let lastDragEnd = 0
function wasDnD() { return Date.now() - lastDragEnd < 300 || Date.now() - dropHandledAt < 300 }

function EditNodePanel({ node, dispatch, customTypes, usedTools, allProjects, onToast }) {
  const [customLabels, setCustomLabels] = useState({})
  const toolRef = useRef(null)

  const update = updates => dispatch({ type: 'UPDATE_NODE', nodeId: node.id, updates })

  const updateMetric = (i, field, value) => {
    const metrics = [...node.metrics]; metrics[i] = { ...metrics[i], [field]: value }; update({ metrics })
  }

  const addMetric = () => {
    if (node.metrics.length >= 4) return
    update({ metrics: [...node.metrics, { label: 'Volume', value: '' }] })
  }

  const removeMetric = i => {
    setCustomLabels(p => { const n = { ...p }; delete n[i]; return n })
    update({ metrics: node.metrics.filter((_, idx) => idx !== i) })
  }

  const handleToolBlur = useCallback(() => {
    const val = node.tool?.trim()
    if (val) dispatch({ type: 'REMEMBER_TOOL', tool: val })
  }, [node.tool, dispatch])

  const allTypes = [
    ...Object.entries(BUILTIN_TYPES).filter(([k]) => k !== 'project').map(([k, v]) => ({ id: k, ...v })),
    ...customTypes.map(t => ({ id: t.id, ...getTypeConfig(t.id, customTypes) })),
  ]

  const isProject = node.nodeType === 'project'
  const refProject = isProject && node.projectId ? allProjects?.find(p => p.id === node.projectId) : null

  return (
    <>
      {!isProject && (
        <div className="edit-field">
          <label>Type</label>
          <div className="type-selector">
            {allTypes.map(t => (
              <button key={t.id} className={`type-btn${node.nodeType === t.id ? ' active' : ''}`}
                onClick={() => update({ nodeType: t.id })}>{t.label}</button>
            ))}
          </div>
        </div>
      )}

      {isProject && refProject && (
        <div className="edit-field">
          <label>Sub-project</label>
          <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 6 }}>{refProject.name}</div>
          <button className="btn-action" onClick={() => dispatch({ type: 'ENTER_PROJECT_NODE', projectId: node.projectId })}>
            Enter Project {'\u2192'}
          </button>
        </div>
      )}

      <div className="edit-field">
        <label>Name</label>
        <input value={node.name} onChange={e => update({ name: e.target.value })} />
      </div>

      <div className="edit-field">
        <label>{node.nodeType === 'decision' ? 'Condition' : 'Description'}</label>
        <textarea value={node.description} onChange={e => update({ description: e.target.value })} rows={2}
          placeholder={node.nodeType === 'decision' ? 'e.g. Is teacher certified?' : ''} />
      </div>

      {!isProject && (
        <div className="edit-field">
          <label>Tool</label>
          <input ref={toolRef} list="tool-suggestions" value={node.tool || ''} placeholder="e.g. Mailchimp, Notion..."
            onChange={e => update({ tool: e.target.value || null })}
            onBlur={handleToolBlur} />
          <datalist id="tool-suggestions">
            {usedTools.map(t => <option key={t} value={t} />)}
          </datalist>
        </div>
      )}

      {!isProject && (
        <div className="edit-field">
          <label>Metrics ({node.metrics.length}/4)</label>
          <div className="metrics-list">
            {node.metrics.map((m, i) => {
              const isCustom = customLabels[i] || !METRIC_LABELS.includes(m.label)
              return (
                <div key={i} className="metric-row">
                  {isCustom ? (
                    <input className="metric-custom-label" value={m.label} placeholder="Label"
                      onChange={e => updateMetric(i, 'label', e.target.value)} />
                  ) : (
                    <select value={m.label} onChange={e => {
                      if (e.target.value === '__custom__') { setCustomLabels(p => ({ ...p, [i]: true })); updateMetric(i, 'label', '') }
                      else updateMetric(i, 'label', e.target.value)
                    }}>
                      {METRIC_LABELS.map(l => <option key={l} value={l}>{l}</option>)}
                      <option value="__custom__">Custom...</option>
                    </select>
                  )}
                  <input value={m.value} placeholder="Value" onChange={e => updateMetric(i, 'value', e.target.value)} />
                  <button className="btn-remove-metric" onClick={() => removeMetric(i)}>{'\u00D7'}</button>
                </div>
              )
            })}
            {node.metrics.length < 4 && <button className="btn-add-metric" onClick={addMetric}>+ Add metric</button>}
          </div>
        </div>
      )}

      <div className="panel-divider" />

      {!isProject && (
        <button className="btn-action" onClick={() => { dispatch({ type: 'SAVE_NODE_MODEL', nodeId: node.id }); onToast('Model saved') }}>
          Save as Model
        </button>
      )}

      <button className="btn-action danger" onClick={() => dispatch({ type: 'DELETE_NODE', nodeId: node.id })}>
        Delete Node
      </button>
    </>
  )
}

function AddNodePanel({ dispatch, nodeModels, customTypes, allProjects, activeProjectId, onDragStart }) {
  const [newTypeName, setNewTypeName] = useState('')
  const [newTypeIcon, setNewTypeIcon] = useState('')

  const addNode = nodeType => {
    if (wasDnD()) return
    dispatch({ type: 'ADD_NODE', nodeType })
  }

  const handleDragStart = (e, type, model) => { onDragStart(e, type, model) }
  const handleDragEnd = () => { lastDragEnd = Date.now() }

  const builtinCards = [
    { type: 'trigger', icon: '\u26A1', label: 'Trigger', sub: 'Entry point', color: '#f59e0b' },
    { type: 'step', icon: '\u25B8', label: 'Step', sub: 'Simple step' },
    { type: 'decision', icon: '\u25C6', label: 'IF', sub: 'Decision branch', color: '#d97706' },
  ]

  const otherProjects = allProjects?.filter(p => p.id !== activeProjectId) || []

  return (
    <>
      <div className="edit-field">
        <label>Add to canvas</label>
        <div className="add-node-grid">
          {builtinCards.map(c => (
            <div key={c.type} className="add-node-card" draggable
              onDragStart={e => handleDragStart(e, c.type)}
              onDragEnd={handleDragEnd}
              onClick={() => addNode(c.type)}>
              <span className="add-node-icon" style={{ color: c.color }}>{c.icon}</span>
              <span className="add-node-label">{c.label}</span>
              <span className="add-node-sublabel">{c.sub}</span>
            </div>
          ))}
          {customTypes.map(ct => (
            <div key={ct.id} className="add-node-card" draggable
              onDragStart={e => handleDragStart(e, ct.id)}
              onDragEnd={handleDragEnd}
              onClick={() => addNode(ct.id)}>
              <span className="add-node-icon" style={{ color: ct.color || '#6366f1' }}>{ct.icon || '\u2726'}</span>
              <span className="add-node-label">{ct.name}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="edit-field">
        <label>Create custom type</label>
        <div className="custom-type-form">
          <input value={newTypeIcon} placeholder="\u2726" style={{ width: 40, minWidth: 40, textAlign: 'center' }}
            onChange={e => setNewTypeIcon(e.target.value)} />
          <input value={newTypeName} placeholder="Type name..."
            onChange={e => setNewTypeName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && newTypeName.trim()) { dispatch({ type: 'ADD_CUSTOM_TYPE', name: newTypeName.trim(), icon: newTypeIcon || '\u2726' }); setNewTypeName(''); setNewTypeIcon('') } }} />
          <button onClick={() => { if (newTypeName.trim()) { dispatch({ type: 'ADD_CUSTOM_TYPE', name: newTypeName.trim(), icon: newTypeIcon || '\u2726' }); setNewTypeName(''); setNewTypeIcon('') } }}>Add</button>
        </div>
      </div>

      {otherProjects.length > 0 && <>
        <div className="panel-divider" />
        <div className="edit-field">
          <label>Insert project</label>
          <div className="add-node-grid">
            {otherProjects.map(p => (
              <div key={p.id} className="add-node-card" draggable
                onDragStart={e => handleDragStart(e, 'project', { name: p.name, projectId: p.id })}
                onDragEnd={handleDragEnd}
                onClick={() => { if (wasDnD()) return; dispatch({ type: 'ADD_NODE', nodeType: 'project', name: p.name, projectId: p.id }) }}>
                <span className="add-node-icon" style={{ color: '#059669' }}>{'\u25A4'}</span>
                <span className="add-node-label">{p.name}</span>
                <span className="add-node-sublabel">{p.nodes.length}n</span>
              </div>
            ))}
          </div>
        </div>
      </>}

      {nodeModels.length > 0 && <>
        <div className="panel-divider" />
        <div className="edit-field">
          <label>Saved models</label>
          <div className="add-node-grid">
            {nodeModels.map(m => (
              <div key={m.id} className="model-card" draggable
                onDragStart={e => handleDragStart(e, m.nodeType, m)}
                onDragEnd={handleDragEnd}
                onClick={() => { if (wasDnD()) return; dispatch({ type: 'ADD_NODE', name: m.name, description: m.description, nodeType: m.nodeType, metrics: m.metrics, tool: m.tool }) }}>
                <span className="add-node-icon">{getTypeConfig(m.nodeType, customTypes).icon}</span>
                <span className="add-node-label">{m.name}</span>
                <button className="model-delete" onClick={e => { e.stopPropagation(); dispatch({ type: 'DELETE_NODE_MODEL', modelId: m.id }) }}>{'\u00D7'}</button>
              </div>
            ))}
          </div>
        </div>
      </>}
    </>
  )
}

export default function EditPanel({ node, dispatch, nodeModels, customTypes, usedTools, allProjects, activeProjectId, onClose, onDragStartFromPanel, onToast }) {
  return (
    <div className="edit-panel">
      <div className="edit-panel-header">
        <h2>{node ? 'Edit Node' : 'Add Node'}</h2>
        <button className="edit-panel-close" onClick={onClose}>{'\u00D7'}</button>
      </div>
      <div className="edit-panel-body">
        {node ? (
          <EditNodePanel node={node} dispatch={dispatch} customTypes={customTypes} usedTools={usedTools} allProjects={allProjects} onToast={onToast} />
        ) : (
          <AddNodePanel dispatch={dispatch} nodeModels={nodeModels} customTypes={customTypes} allProjects={allProjects} activeProjectId={activeProjectId} onDragStart={onDragStartFromPanel} />
        )}
      </div>
    </div>
  )
}
