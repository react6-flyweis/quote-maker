import { useState, useMemo } from 'react'
import dataJson from './data.json'

// TypeScript definitions matching data.json
interface DataItem {
  _id: string
  partCode: string
  partColor: string | null
  description: string
  category: string
  costUnit: number | null
  totalQty: number
  totalLengthFeet: number
  totalWeight: number
  totalCost: number
  buildings: number[]
  markIds: string[]
}

interface DataRoot {
  totalCost: number
  totalWeight: number
  totalPanelsArea: number
  itemCount: number
  items: DataItem[]
}

const typedData = dataJson as unknown as DataRoot

type SortField = 'partCode' | 'description' | 'category' | 'totalQty' | 'unitCost' | 'lineTotal'
type SortDirection = 'asc' | 'desc'

function App() {
  // 1. Core State: Custom unit costs mapping _id -> custom unit cost
  const [customUnitCosts, setCustomUnitCosts] = useState<Record<string, number>>(() => {
    const initialCosts: Record<string, number> = {}
    typedData.items.forEach((item) => {
      initialCosts[item._id] = 0
    })
    return initialCosts
  })

  // 2. Search & Filtering State
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')

  // 3. Pagination State
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(25)

  // 4. Sorting State
  const [sortField, setSortField] = useState<SortField>('partCode')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')

  // Derive unique categories for the filter dropdown
  const categories = useMemo(() => {
    const set = new Set<string>()
    typedData.items.forEach((item) => {
      if (item.category) {
        set.add(item.category)
      }
    })
    return Array.from(set).sort()
  }, [])

  // 5. Handle Cost Input Changes
  const handleCostChange = (id: string, value: string) => {
    // Sanitize input to allow float numbers
    const numValue = value === '' ? 0 : parseFloat(value)
    if (!isNaN(numValue) && numValue >= 0) {
      setCustomUnitCosts((prev) => ({
        ...prev,
        [id]: numValue,
      }))
    }
  }

  // 6. Reset all custom costs to 0
  const handleReset = () => {
    if (window.confirm('Are you sure you want to reset all unit costs to 0?')) {
      const initialCosts: Record<string, number> = {}
      typedData.items.forEach((item) => {
        initialCosts[item._id] = 0
      })
      setCustomUnitCosts(initialCosts)
    }
  }

  // 7. Calculate Project Totals (based on the entire dataset, including updates)
  const totals = useMemo(() => {
    let grandTotalCost = 0
    let totalQtySum = 0

    typedData.items.forEach((item) => {
      const unitCost = customUnitCosts[item._id] ?? 0
      grandTotalCost += unitCost * item.totalQty
      totalQtySum += item.totalQty
    })

    return {
      grandTotalCost,
      totalQtySum,
      itemCount: typedData.items.length,
    }
  }, [customUnitCosts])

  // 8. Filter & Sort Items
  const processedItems = useMemo(() => {
    let results = [...typedData.items]

    // A. Filter by Category
    if (selectedCategory) {
      results = results.filter((item) => item.category === selectedCategory)
    }

    // B. Filter by Search Query
    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase()
      results = results.filter(
        (item) =>
          item.partCode.toLowerCase().includes(query) ||
          item.description.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query)
      )
    }

    // C. Apply Sorting
    results.sort((a, b) => {
      let valA: string | number = ''
      let valB: string | number = ''

      if (sortField === 'partCode') {
        valA = a.partCode
        valB = b.partCode
      } else if (sortField === 'description') {
        valA = a.description
        valB = b.description
      } else if (sortField === 'category') {
        valA = a.category
        valB = b.category
      } else if (sortField === 'totalQty') {
        valA = a.totalQty
        valB = b.totalQty
      } else if (sortField === 'unitCost') {
        valA = customUnitCosts[a._id] ?? 0
        valB = customUnitCosts[b._id] ?? 0
      } else if (sortField === 'lineTotal') {
        valA = (customUnitCosts[a._id] ?? 0) * a.totalQty
        valB = (customUnitCosts[b._id] ?? 0) * b.totalQty
      }

      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortDirection === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA)
      } else {
        const numA = Number(valA)
        const numB = Number(valB)
        return sortDirection === 'asc' ? numA - numB : numB - numA
      }
    })

    return results
  }, [searchQuery, selectedCategory, sortField, sortDirection, customUnitCosts])

  // 9. Pagination Calculations
  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage
    return processedItems.slice(startIndex, startIndex + itemsPerPage)
  }, [processedItems, currentPage, itemsPerPage])

  const totalPages = Math.max(1, Math.ceil(processedItems.length / itemsPerPage))

  // Helper to handle sort clicks
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
    setCurrentPage(1) // Reset to first page when sorting changes
  }

  // Format currency helper
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(val)
  }

  // Determine Category Badge CSS Class
  const getCategoryBadgeClass = (category: string) => {
    const cat = category.toUpperCase()
    if (cat.includes('ANGLE')) return 'badge-angles'
    if (cat.includes('PLATE') || cat.includes('CONNECTION')) return 'badge-plates'
    if (cat.includes('ACCESSOR') || cat.includes('SEALANT')) return 'badge-accessories'
    if (cat.includes('BRAC') || cat.includes('CABLE')) return 'badge-bracing'
    if (cat.includes('JAMB') || cat.includes('DOOR') || cat.includes('HEADER')) return 'badge-jambs'
    return 'badge-default'
  }

  return (
    <>
      <header className="app-header">
        <h1>Quote Estimator & Bill of Materials</h1>
        <p>Manage and calculate unit costs dynamically for individual line items.</p>
      </header>

      {/* Summary Cards */}
      <section className="summary-grid">
        <div className="summary-card">
          <div>
            <span className="label">Total Items</span>
            <p className="value">{totals.itemCount}</p>
          </div>
          <span className="subtext">{processedItems.length} matching current filters</span>
        </div>

        <div className="summary-card">
          <div>
            <span className="label">Total Quantity</span>
            <p className="value">{totals.totalQtySum.toLocaleString()}</p>
          </div>
          <span className="subtext">Sum of quantities across all parts</span>
        </div>

        <div className="summary-card highlight">
          <div>
            <span className="label">Grand Total Quote Cost</span>
            <p className="value">{formatCurrency(totals.grandTotalCost)}</p>
          </div>
          <span className="subtext" style={{ color: 'var(--accent)' }}>
            Recalculated dynamically from unit costs
          </span>
        </div>
      </section>

      {/* Controls: Search, Filters, Reset */}
      <section className="control-bar">
        <div className="search-wrapper">
          <svg className="search-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            type="text"
            className="search-input"
            placeholder="Search by code, description, or category..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setCurrentPage(1)
            }}
          />
        </div>

        <div className="filter-group">
          <select
            className="filter-select"
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value)
              setCurrentPage(1)
            }}
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat.replace(/_/g, ' ')}
              </option>
            ))}
          </select>

          <button className="btn-secondary" onClick={handleReset} title="Reset all custom costs to 0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
            </svg>
            Reset Costs
          </button>
        </div>

        <span className="results-count">
          Showing {processedItems.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} -{' '}
          {Math.min(currentPage * itemsPerPage, processedItems.length)} of {processedItems.length} items
        </span>
      </section>

      {/* Table Container */}
      <section className="table-card">
        <div className="table-wrapper">
          {paginatedItems.length === 0 ? (
            <div className="no-results">
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <h3>No items found</h3>
              <p>Try refining your search or category filters.</p>
            </div>
          ) : (
            <table className="estimator-table">
              <thead>
                <tr>
                  <th className="sortable" onClick={() => handleSort('partCode')}>
                    Part Code
                    {sortField === 'partCode' && (
                      <span className="sort-indicator">
                        {sortDirection === 'asc' ? '↑' : '↓'}
                      </span>
                    )}
                  </th>
                  <th className="sortable" onClick={() => handleSort('description')}>
                    Description
                    {sortField === 'description' && (
                      <span className="sort-indicator">
                        {sortDirection === 'asc' ? '↑' : '↓'}
                      </span>
                    )}
                  </th>
                  <th className="sortable" onClick={() => handleSort('category')}>
                    Category
                    {sortField === 'category' && (
                      <span className="sort-indicator">
                        {sortDirection === 'asc' ? '↑' : '↓'}
                      </span>
                    )}
                  </th>
                  <th className="sortable numeric-cell" onClick={() => handleSort('totalQty')}>
                    Qty
                    {sortField === 'totalQty' && (
                      <span className="sort-indicator">
                        {sortDirection === 'asc' ? '↑' : '↓'}
                      </span>
                    )}
                  </th>
                  <th className="sortable numeric-cell" onClick={() => handleSort('unitCost')}>
                    Unit Cost
                    {sortField === 'unitCost' && (
                      <span className="sort-indicator">
                        {sortDirection === 'asc' ? '↑' : '↓'}
                      </span>
                    )}
                  </th>
                  <th className="sortable numeric-cell" onClick={() => handleSort('lineTotal')}>
                    Total Cost
                    {sortField === 'lineTotal' && (
                      <span className="sort-indicator">
                        {sortDirection === 'asc' ? '↑' : '↓'}
                      </span>
                    )}
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedItems.map((item) => {
                  const unitCost = customUnitCosts[item._id] ?? 0
                  const lineTotal = unitCost * item.totalQty

                  return (
                    <tr key={item._id}>
                      <td className="part-code-cell">{item.partCode}</td>
                      <td className="description-cell" title={item.description}>
                        {item.description || '—'}
                      </td>
                      <td>
                        <span className={`badge ${getCategoryBadgeClass(item.category)}`}>
                          {item.category.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="numeric-cell qty-cell">{item.totalQty.toLocaleString()}</td>
                      <td className="numeric-cell">
                        <div className="cost-input-wrapper">
                          <span className="cost-input-symbol">$</span>
                          <input
                            type="number"
                            className="cost-input"
                            min="0"
                            step="0.01"
                            value={unitCost === 0 ? '' : unitCost}
                            placeholder="0.00"
                            onChange={(e) => handleCostChange(item._id, e.target.value)}
                          />
                        </div>
                      </td>
                      <td className="numeric-cell line-total-cell">
                        {formatCurrency(lineTotal)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Row */}
        {processedItems.length > 0 && (
          <div className="pagination-row">
            <div className="page-size-selector">
              <span>Show</span>
              <select
                className="page-size-select"
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value))
                  setCurrentPage(1)
                }}
              >
                <option value={10}>10 items</option>
                <option value={25}>25 items</option>
                <option value={50}>50 items</option>
                <option value={100}>100 items</option>
              </select>
            </div>

            <div className="pagination-controls">
              <button
                className="btn-page"
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
              >
                ‹ Prev
              </button>

              {/* Dynamic Page Buttons: show active page, and a few surrounding pages if large count */}
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => {
                  // Show current page, first page, last page, and pages immediately adjacent to current page
                  return (
                    p === 1 ||
                    p === totalPages ||
                    Math.abs(p - currentPage) <= 1
                  )
                })
                .map((p, i, arr) => {
                  const elements = []
                  // If there's a gap between current page and previous shown page, insert an ellipsis
                  if (i > 0 && p - arr[i - 1] > 1) {
                    elements.push(
                      <span key={`ell-${p}`} className="pagination-ellipsis" style={{ padding: '0 0.5rem', color: 'var(--text-muted)' }}>
                        ...
                      </span>
                    )
                  }
                  elements.push(
                    <button
                      key={p}
                      className={`btn-page ${currentPage === p ? 'active' : ''}`}
                      onClick={() => setCurrentPage(p)}
                    >
                      {p}
                    </button>
                  )
                  return elements
                })}

              <button
                className="btn-page"
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
              >
                Next ›
              </button>
            </div>
          </div>
        )}
      </section>
    </>
  )
}

export default App
