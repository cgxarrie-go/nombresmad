import React, { useEffect, useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  TextField,
  Tooltip,
  Typography,
  Autocomplete,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import FilterAltOffIcon from '@mui/icons-material/FilterAltOff'
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined'
import PersonRoundedIcon from '@mui/icons-material/PersonRounded'
import SearchIcon from '@mui/icons-material/Search'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import InputAdornment from '@mui/material/InputAdornment'
import AdminsDialog from './AdminsDialog'
import ItemDialog, { emptyItem } from './ItemDialog'
import { navigate } from './route'
import {
  PAGE_SIZE,
  createItem,
  deleteItem,
  deletePicture,
  errorMessage,
  fetchItem,
  fetchItems,
  fetchNextItemID,
  fetchOptions,
  importData,
  pictureSrc,
  updateItem,
  uploadPicture,
} from './api'

const COLUMNS = [
  { id: 'id', label: 'Número', width: 76 },
  { id: 'picture', label: 'Foto', width: 64, sortable: false },
  { id: 'dateCreated', label: 'Fecha de realización', minWidth: 150 },
  { id: 'text', label: 'Nombre', minWidth: 140 },
  { id: 'size', label: 'Tamaño', minWidth: 100 },
  { id: 'thicknesses', label: 'Grosor', minWidth: 100 },
  { id: 'woodType', label: 'Tipo de madera', minWidth: 140 },
  { id: 'deliveredTo', label: 'Entregado a', minWidth: 140 },
  { id: 'group', label: 'Grupo', minWidth: 140 },
  { id: 'deliveryDate', label: 'Fecha de entrega', minWidth: 140 },
  { id: 'price', label: 'Precio', width: 90, align: 'right' },
  { id: 'deliveredWithBox', label: 'Caja', width: 80 },
]

const EMPTY_PAGE = { items: [], page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 0 }

function cellText(item, column) {
  if (column === 'deliveredWithBox') return item.deliveredWithBox ? 'Sí' : 'No'
  if (column === 'price') return item.price ?? 0
  const value = item[column]
  return value === '' || value == null ? '—' : value
}

function PaginationActions({ page, onPageChange, count, rowsPerPage }) {
  const pageCount = Math.max(1, Math.ceil(count / rowsPerPage))
  const [pageInput, setPageInput] = useState(String(page + 1))

  useEffect(() => {
    setPageInput(String(page + 1))
  }, [page])

  function goToPage() {
    const requestedPage = Number(pageInput)
    if (!Number.isInteger(requestedPage) || requestedPage < 1) {
      setPageInput(String(page + 1))
      return
    }

    const nextPage = Math.min(requestedPage, pageCount)
    setPageInput(String(nextPage))
    if (nextPage !== page + 1) onPageChange(null, nextPage - 1)
  }

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', ml: 2 }}>
      <TextField
        size="small"
        type="number"
        label="Página"
        value={pageInput}
        onChange={(event) => setPageInput(event.target.value)}
        onBlur={goToPage}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            goToPage()
            event.currentTarget.blur()
          }
        }}
        inputProps={{ min: 1, max: pageCount, 'aria-label': 'Número de página' }}
        sx={{ width: 90, mr: 1 }}
      />
      <IconButton
        onClick={(event) => onPageChange(event, page - 1)}
        disabled={page === 0}
        aria-label="Página anterior"
        size="small"
      >
        <ChevronLeftIcon />
      </IconButton>
      <IconButton
        onClick={(event) => onPageChange(event, page + 1)}
        disabled={page >= pageCount - 1}
        aria-label="Página siguiente"
        size="small"
      >
        <ChevronRightIcon />
      </IconButton>
    </Box>
  )
}

export default function App({ username, onLogout }) {
  const [query, setQuery] = useState({
    page: 1,
    sort: 'id',
    order: 'asc',
    q: '',
    woodType: '',
    group: '',
    delivered: '',
    deliveredWithBox: '',
  })
  const [qInput, setQInput] = useState('')
  const [groupInput, setGroupInput] = useState('')
  const [pageData, setPageData] = useState(EMPTY_PAGE)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [options, setOptions] = useState({ woodTypes: [], groups: [] })
  const [editor, setEditor] = useState(null)
  const [saving, setSaving] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [menuAnchor, setMenuAnchor] = useState(null)
  const [adminsOpen, setAdminsOpen] = useState(false)
  const [importing, setImporting] = useState(false)
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'success' })
  const openSeq = useRef(0)
  const importInput = useRef(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = qInput.trim()
      const group = groupInput.trim()
      setQuery((prev) => {
        if (prev.q === q && prev.group === group) return prev
        return { ...prev, q, group, page: 1 }
      })
    }, 300)
    return () => clearTimeout(timer)
  }, [qInput, groupInput])

  useEffect(() => {
    let active = true
    setLoading(true)
    fetchItems(query)
      .then((data) => {
        if (!active) return
        setPageData(data)
        setLoadError('')
        if (data.totalPages > 0 && query.page > data.totalPages) {
          setQuery((prev) => (prev.page === query.page ? { ...prev, page: data.totalPages } : prev))
        }
      })
      .catch((err) => {
        if (!active) return
        setLoadError(errorMessage(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [query, reloadKey])

  useEffect(() => {
    fetchOptions().then(setOptions).catch(() => {})
  }, [reloadKey])

  function refresh() {
    setReloadKey((key) => key + 1)
  }

  function setFilter(patch) {
    setQuery((prev) => ({ ...prev, ...patch, page: 1 }))
  }

  function clearFilters() {
    setQInput('')
    setGroupInput('')
    setQuery((prev) => ({ ...prev, q: '', group: '', woodType: '', delivered: '', deliveredWithBox: '', page: 1 }))
  }

  function toggleSort(field) {
    setQuery((prev) => {
      if (prev.sort === field) {
        return { ...prev, order: prev.order === 'asc' ? 'desc' : 'asc', page: 1 }
      }
      return { ...prev, sort: field, order: 'asc', page: 1 }
    })
  }

  function closeEditor() {
    openSeq.current += 1
    setEditor(null)
  }

  async function openExisting(mode, row) {
    const seq = ++openSeq.current
    setEditor({ mode, item: row, loading: true })
    try {
      const item = await fetchItem(row.id)
      if (openSeq.current !== seq) return
      setEditor({ mode, item, loading: false })
    } catch (err) {
      if (openSeq.current !== seq) return
      setEditor(null)
      notify('error', errorMessage(err))
    }
  }

  async function openCreate() {
    const seq = ++openSeq.current
    setEditor({ mode: 'create', item: emptyItem(), loading: true })
    try {
      const id = await fetchNextItemID()
      if (openSeq.current !== seq) return
      setEditor({ mode: 'create', item: { ...emptyItem(), id }, loading: false })
    } catch (err) {
      if (openSeq.current !== seq) return
      setEditor(null)
      notify('error', errorMessage(err))
    }
  }

  async function handleSave(payload, picture) {
    setSaving(true)
    try {
      const saved = editor.mode === 'create'
        ? await createItem(payload)
        : await updateItem(editor.item.id, editor.mode === 'delivery'
          ? { ...editor.item, ...payload }
          : payload)
      try {
        if (picture?.file) {
          await uploadPicture(saved.id, picture.file)
        } else if (picture?.remove && editor.mode !== 'create') {
          await deletePicture(saved.id)
        }
        notify('success', editor.mode === 'create' ? 'Nombre creado' : editor.mode === 'delivery' ? 'Entrega guardada' : 'Cambios guardados')
      } catch (err) {
        notify('error', `El nombre se guardó, pero no se pudo guardar la foto. ${errorMessage(err)}`)
      }
      if (editor.mode === 'delivery') {
        setEditor({ mode: 'view', item: saved, loading: false })
        refresh()
        return
      }
      closeEditor()
      refresh()
    } catch (err) {
      notify('error', errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  function askDelete(item) {
    const requiredText = String(item.text || item.id).trim()
    setConfirm({
      title: 'Eliminar nombre',
      body: `Para confirmar la eliminación, escribe el nombre “${requiredText}”. Esta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar',
      danger: true,
      requiredText,
      inputText: '',
      run: async () => {
        await deleteItem(item.id)
        if (editor?.item?.id === item.id) closeEditor()
        notify('success', 'Nombre eliminado')
        refresh()
      },
    })
  }

  function askImport() {
    setMenuAnchor(null)
    importInput.current?.click()
  }

  async function handleImportFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setImporting(true)
    try {
      const result = await importData(file)
      notify('success', `Importación completada: ${result.added} añadidos, ${result.skipped} no añadidos`)
      refresh()
    } catch (err) {
      notify('error', errorMessage(err))
    } finally {
      setImporting(false)
    }
  }

  async function runConfirm() {
    if (!confirm) return
    setConfirming(true)
    try {
      await confirm.run()
      setConfirm(null)
    } catch (err) {
      notify('error', errorMessage(err))
    } finally {
      setConfirming(false)
    }
  }

  function notify(severity, message) {
    setSnack({ open: true, severity, message })
  }

  function actionButtons(item) {
    return (
      <>
        <Tooltip title="Ver">
          <IconButton size="small" aria-label={`Ver ${item.text}`} onClick={() => openExisting('view', item)}>
            <VisibilityOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Editar">
          <IconButton size="small" aria-label={`Editar ${item.text}`} onClick={() => openExisting('edit', item)}>
            <EditOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Eliminar">
          <IconButton size="small" color="error" aria-label={`Eliminar ${item.text}`} onClick={() => askDelete(item)}>
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </>
    )
  }

  const filtersActive = Boolean(qInput || groupInput || query.woodType || query.delivered || query.deliveredWithBox)
  const from = pageData.total === 0 ? 0 : (query.page - 1) * PAGE_SIZE + 1
  const to = Math.min(query.page * PAGE_SIZE, pageData.total)

  return (
    <Box className="app-shell">
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 1, sm: 2, lg: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, alignItems: 'flex-end', flexWrap: 'wrap', mb: 2.5 }}>
          <Box>
            <Typography variant="h4" component="h1">NombresMad</Typography>
            <Typography variant="body2" color="text.secondary">
              Nombres de madera · {pageData.total.toLocaleString('es-ES')} en total
              {pageData.total > 0 ? ` · ${from}–${to}` : ''}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Button variant="outlined" onClick={() => navigate('/')}>Galería</Button>
            <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>Nuevo</Button>
            <Button variant="outlined" onClick={(event) => setMenuAnchor(event.currentTarget)} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>Mantenimiento</Button>
            <Tooltip title={username ? `Salir (${username})` : 'Salir'}>
              <IconButton
                aria-label={username ? `Salir (${username})` : 'Salir'}
                onClick={onLogout}
                sx={{ ml: 0.5 }}
              >
                <LogoutOutlinedIcon />
              </IconButton>
            </Tooltip>
          </Stack>
          <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
            <MenuItem onClick={() => { setMenuAnchor(null); setAdminsOpen(true) }}>Administradores</MenuItem>
            <MenuItem onClick={askImport} disabled={importing}>{importing ? 'Importando…' : 'Importar initial_load.json'}</MenuItem>
          </Menu>
          <input
            ref={importInput}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={handleImportFile}
          />
        </Box>

        <Paper sx={{ p: 2, mb: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.5fr 1fr 1fr 140px 150px' }, gap: 1.5, alignItems: 'center' }}>
            <TextField
              size="small"
              label="Buscar por nombre"
              placeholder="Nombre"
              value={qInput}
              onChange={(event) => setQInput(event.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>
                ),
              }}
            />
            <Autocomplete
              freeSolo
              options={options.groups}
              inputValue={groupInput}
              onInputChange={(_, value) => setGroupInput(value)}
              renderInput={(params) => <TextField {...params} size="small" label="Grupo" />}
            />
            <TextField
              select
              size="small"
              label="Madera"
              value={query.woodType}
              onChange={(event) => setFilter({ woodType: event.target.value })}
            >
              <MenuItem value="">Todas</MenuItem>
              {options.woodTypes.map((wood) => <MenuItem key={wood} value={wood}>{wood}</MenuItem>)}
            </TextField>
            <TextField
              select
              size="small"
              label="Entregado"
              value={query.delivered}
              onChange={(event) => setFilter({ delivered: event.target.value })}
              sx={{ minWidth: 130 }}
            >
              <MenuItem value="">Todos</MenuItem>
              <MenuItem value="true">Sí</MenuItem>
              <MenuItem value="false">No</MenuItem>
            </TextField>
            <TextField
              select
              size="small"
              label="Caja"
              value={query.deliveredWithBox}
              onChange={(event) => setFilter({ deliveredWithBox: event.target.value })}
              sx={{ minWidth: 130 }}
            >
              <MenuItem value="">Todas</MenuItem>
              <MenuItem value="true">Con caja</MenuItem>
              <MenuItem value="false">Sin caja</MenuItem>
            </TextField>
          </Box>
          {filtersActive ? (
            <Button size="small" startIcon={<FilterAltOffIcon />} onClick={clearFilters} sx={{ mt: 1 }}>
              Quitar filtros
            </Button>
          ) : null}
        </Paper>

        <Paper sx={{ overflow: 'hidden' }}>
          {loading ? <LinearProgress /> : <Box sx={{ height: 4 }} />}
          {loadError ? <Alert severity="error" sx={{ m: 2 }}>{loadError}</Alert> : null}
          <TableContainer className="table-scroll desktop-items-table">
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell className="actions-cell actions-compact">Acciones</TableCell>
                  {COLUMNS.map((column) => (
                    <TableCell key={column.id} align={column.align} sx={{ minWidth: column.minWidth, width: column.width }}>
                      {column.sortable === false ? column.label : (
                        <TableSortLabel
                          active={query.sort === column.id}
                          direction={query.sort === column.id ? query.order : 'asc'}
                          onClick={() => toggleSort(column.id)}
                        >
                          {column.label}
                        </TableSortLabel>
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {!loading && pageData.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={COLUMNS.length + 1} sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
                      {filtersActive ? 'Ningún nombre coincide con los filtros.' : 'Todavía no hay nombres.'}
                    </TableCell>
                  </TableRow>
                ) : pageData.items.map((item) => (
                  <TableRow key={item.id} hover onClick={() => openExisting('view', item)} sx={{ cursor: 'pointer' }}>
                    <TableCell className="actions-cell actions-compact" onClick={(event) => event.stopPropagation()}>
                      {actionButtons(item)}
                    </TableCell>
                    {COLUMNS.map((column) => (
                      <TableCell key={column.id} align={column.align}>
                        {column.id === 'picture' ? (
                          item.picture ? (
                            <Box
                              component="img"
                              src={pictureSrc(item)}
                              alt=""
                              loading="lazy"
                              sx={{ width: 36, height: 36, objectFit: 'cover', borderRadius: 0.5, display: 'block', bgcolor: 'action.hover' }}
                            />
                          ) : '—'
                        ) : column.id === 'deliveredWithBox' ? (
                          <Chip size="small" variant="outlined" label={item.deliveredWithBox ? 'Sí' : 'No'} color={item.deliveredWithBox ? 'success' : 'default'} />
                        ) : column.id === 'text' ? (
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{cellText(item, column.id)}</Typography>
                        ) : cellText(item, column.id)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <Box className="mobile-items-list">
            {!loading && pageData.items.length === 0 ? (
              <Typography sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
                {filtersActive ? 'Ningún nombre coincide con los filtros.' : 'Todavía no hay nombres.'}
              </Typography>
            ) : pageData.items.map((item) => {
              const deliveredTo = String(item.deliveredTo || '').trim()
              const delivered = Boolean(deliveredTo)
              const details = [item.size, item.woodType].filter(Boolean).join(' | ')
              return (
                <Box
                  key={item.id}
                  component="button"
                  type="button"
                  onClick={() => openExisting('view', item)}
                  aria-label={`${item.text || 'Nombre'}, ${delivered ? 'entregado' : 'no entregado'}`}
                  sx={{
                    width: '100%',
                    minHeight: 76,
                    px: 1.5,
                    py: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    border: 0,
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'transparent',
                    color: 'inherit',
                    font: 'inherit',
                    textAlign: 'left',
                    cursor: 'pointer',
                    '&:last-child': { borderBottom: 0 },
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                >
                  <PersonRoundedIcon
                    aria-hidden="true"
                    sx={{ flex: '0 0 auto', fontSize: 42, color: delivered ? 'success.main' : 'error.main' }}
                  />
                  <Typography
                    variant="h6"
                    component="span"
                    noWrap
                    sx={{ flex: '1 1 42%', minWidth: 0, fontSize: '1.15rem', fontWeight: 500 }}
                  >
                    {item.text || '—'}
                  </Typography>
                  <Box sx={{ flex: '1 1 58%', minWidth: 0, textAlign: 'right' }}>
                    {deliveredTo ? (
                      <Typography variant="body2" component="div" color="text.secondary" noWrap sx={{ fontSize: '0.9rem' }}>
                        {deliveredTo}
                      </Typography>
                    ) : null}
                    {details ? (
                      <Typography variant="body2" component="div" color="text.secondary" noWrap sx={{ mt: 0.5, fontSize: '0.9rem' }}>
                        {details}
                      </Typography>
                    ) : null}
                  </Box>
                </Box>
              )
            })}
          </Box>
          <TablePagination
            component="div"
            count={pageData.total}
            page={Math.max(0, query.page - 1)}
            onPageChange={(_, page) => setQuery((prev) => ({ ...prev, page: page + 1 }))}
            rowsPerPage={PAGE_SIZE}
            rowsPerPageOptions={[PAGE_SIZE]}
            ActionsComponent={PaginationActions}
            labelRowsPerPage="Por página"
            labelDisplayedRows={({ from: rowFrom, to: rowTo, count }) => `${rowFrom}–${rowTo} de ${count}`}
          />
        </Paper>
      </Container>

      <ItemDialog
        open={Boolean(editor)}
        mode={editor?.mode}
        item={editor?.item}
        loading={Boolean(editor?.loading)}
        saving={saving}
        options={options}
        onClose={closeEditor}
        onEdit={(mode) => setEditor((current) => current && { ...current, mode: mode || 'edit' })}
        onDelete={() => editor?.item && askDelete(editor.item)}
        onCancelDelivery={() => setEditor((current) => current && { ...current, mode: 'view' })}
        onSubmit={handleSave}
      />

      <Dialog open={Boolean(confirm)} onClose={() => { if (!confirming) setConfirm(null) }} maxWidth="xs" fullWidth>
        <DialogTitle>{confirm?.title}</DialogTitle>
        <DialogContent>
          <Typography>{confirm?.body}</Typography>
          {confirm?.requiredText != null ? (
            <TextField
              autoFocus
              fullWidth
              margin="normal"
              label="Nombre"
              value={confirm.inputText}
              onChange={(event) => setConfirm((current) => current && ({ ...current, inputText: event.target.value }))}
            />
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setConfirm(null)} disabled={confirming}>Cancelar</Button>
          <Button
            variant="contained"
            color={confirm?.danger ? 'error' : 'primary'}
            onClick={runConfirm}
            disabled={confirming || (confirm?.requiredText != null && confirm.inputText.trim() !== confirm.requiredText)}
          >
            {confirm?.confirmLabel}
          </Button>
        </DialogActions>
      </Dialog>

      <AdminsDialog
        open={adminsOpen}
        username={username}
        onClose={() => setAdminsOpen(false)}
        onNotify={notify}
      />

      <Snackbar open={snack.open} autoHideDuration={4000} onClose={() => setSnack((prev) => ({ ...prev, open: false }))} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={snack.severity} onClose={() => setSnack((prev) => ({ ...prev, open: false }))} variant="filled">{snack.message}</Alert>
      </Snackbar>
    </Box>
  )
}
