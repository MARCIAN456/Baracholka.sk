import { useEffect, useRef, useState } from 'react'
import type { DragEvent, FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { itemsApi } from '../api'
import { ApiError } from '../api/client'
import type { ItemDetail, ItemImage, ItemWeight } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { Icon } from '../components/Icon'
import { Alert, Badge, Button, ButtonLink, EmptyState, OptionCard, Spinner, TextAreaField, TextField } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { CATEGORIES, CATEGORY_LABELS, WEIGHTS, WEIGHT_LABELS, formatPrice } from '../lib/format'
import { SHIPPING_PRICES } from '../lib/shipping'
import { MAX_PHOTOS, PHOTO_TYPES, checkPhotos, parsePrice, validateItem } from '../lib/validation'
import type { ItemErrors, ItemValues } from '../lib/validation'
import s from './pages.module.css'

interface NewPhoto { file: File; url: string }

const EMPTY: ItemValues = { title: '', description: '', price: '', category: 'other', weight: '1_to_5kg' }

// /pridat = nový inzerát, /upravit/:id = úprava existujúceho (najprv ho načítame).
export function ItemFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const isEdit = mode === 'edit'
  const { data: item, error, loading } = useAsync(
    // Vlastný endpoint: verejný detail neschválené inzeráty nevracia.
    () => (isEdit ? itemsApi.mineById(id) : Promise.resolve(null)),
    [isEdit, id],
  )

  if (loading) return <div className="page"><Spinner /></div>
  if (!isEdit) return <ItemForm item={null} />
  if (error || !item) {
    return <div className="page"><EmptyState title="Inzerát sa nenašiel"><ButtonLink to="/moje-inzeraty" variant="outline">Moje inzeráty</ButtonLink></EmptyState></div>
  }
  if (user && item.user_id !== user.id) return <div className="page"><Alert>Upravovať môžeš iba vlastné inzeráty.</Alert></div>
  if (item.is_sold) return <div className="page"><Alert>Predaný inzerát sa nedá upraviť.</Alert></div>
  if (item.status === 'pending') {
    return (
      <div className="page">
        <Alert tone="info">Inzerát čaká na schválenie administrátorom. Upraviť ho môžeš až po rozhodnutí.</Alert>
        <ButtonLink to="/moje-inzeraty" variant="outline">Moje inzeráty</ButtonLink>
      </div>
    )
  }
  return <ItemForm key={item.id} item={item} />
}

function ItemForm({ item }: { item: ItemDetail | null }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isEdit = item !== null

  const [values, setValues] = useState<ItemValues>(() =>
    item
      ? { title: item.title, description: item.description ?? '', price: String(item.price), category: item.category, weight: item.weight }
      : EMPTY,
  )
  const [errors, setErrors] = useState<ItemErrors>({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [existing, setExisting] = useState<ItemImage[]>(item?.images ?? [])
  const [photos, setPhotos] = useState<NewPhoto[]>([])
  const [dragOver, setDragOver] = useState(false)

  // Pri odchode zo stránky uvoľníme náhľady fotiek z pamäte.
  const photosRef = useRef<NewPhoto[]>([])
  useEffect(() => {
    photosRef.current = photos
  }, [photos])
  useEffect(() => () => photosRef.current.forEach(p => URL.revokeObjectURL(p.url)), [])

  const needsIban = !isEdit && !user?.iban
  const photoCount = existing.length + photos.length

  const set = (key: keyof ItemValues) => (e: { target: { value: string } }) => setValues(v => ({ ...v, [key]: e.target.value }))

  function addFiles(list: FileList | null) {
    const files = Array.from(list ?? [])
    if (!files.length) return
    const problem = checkPhotos(files, photoCount)
    if (problem) return setErrors(e => ({ ...e, photos: problem }))
    setErrors(e => ({ ...e, photos: undefined }))
    setPhotos(p => [...p, ...files.map(file => ({ file, url: URL.createObjectURL(file) }))])
  }

  function removeNew(index: number) {
    URL.revokeObjectURL(photos[index].url)
    setPhotos(p => p.filter((_, i) => i !== index))
  }

  async function removeExisting(image: ItemImage) {
    if (!item || !confirm('Odstrániť túto fotku?')) return
    try {
      await itemsApi.deleteImage(item.id, image.id)
      setExisting(list => list.filter(i => i.id !== image.id))
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : 'Fotku sa nepodarilo odstrániť.')
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragOver(false)
    addFiles(e.dataTransfer.files)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const found = validateItem(values)
    setErrors(found)
    setFormError('')
    if (Object.keys(found).length) return

    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      price: parsePrice(values.price),
      category: values.category,
      weight: values.weight,
    }

    setSaving(true)
    let savedId: string
    try {
      savedId = item ? (await itemsApi.update(item.id, payload)).id : (await itemsApi.create(payload)).id
    } catch (err) {
      setSaving(false)
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors as ItemErrors)
        setFormError(err.message)
      } else setFormError('Niečo sa pokazilo.')
      return
    }

    // Inzerát je uložený; fotky nahrávame zvlášť (multipart pole „files“).
    let notice = isEdit ? 'Inzerát bol upravený. Do katalógu sa vráti po opätovnom schválení administrátorom.' :'Inzerát bol odoslaný. Do katalógu sa dostane po schválení administrátorom.'
    if (photos.length) {
      try {
        await itemsApi.uploadImages(savedId, photos.map(p => p.file))
      } catch (err) {
        notice += ` Fotky sa však nepodarilo nahrať (${err instanceof ApiError ? err.message : 'neznáma chyba'}). Skús ich pridať v úprave inzerátu.`
      }
    }
    navigate('/moje-inzeraty', { state: { notice } })
  }

  return (
    <form className="page" onSubmit={submit} noValidate>
      <div className="stack" style={{ gap: 6 }}>
        <h1>{isEdit ? 'Upraviť inzerát' : 'Pridať inzerát'}</h1>
        <p className="muted">
          {isEdit ? 'Po uložení inzerát znova skontroluje administrátor.' :'Po odoslaní inzerát skontroluje administrátor. Do katalógu sa dostane po schválení.'}
        </p>
      </div>

      {needsIban && (
        <Alert>
          Pred pridaním inzerátu potrebujeme tvoj IBAN, aby sme ti mohli poslať peniaze za predaj.{' '}
          <Link to="/profil" className="link">Nastaviť IBAN v profile</Link>
        </Alert>
      )}
      {formError && <Alert>{formError}</Alert>}

      <fieldset disabled={needsIban || saving} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <div className={s.columns}>
          <div className="stack" style={{ gap: 24 }}>
            <section className="panel">
              <div className="row between wrap">
                <h3>Fotky</h3>
                <span className="small muted">{photoCount} / {MAX_PHOTOS} · JPG, PNG, WebP do 5 MB</span>
              </div>
              <div className={s.photoGrid}>
                {existing.map(img => (
                  <div key={img.id} className={s.photoTile}>
                    <img src={img.image_url} alt="" />
                    <button type="button" className={s.photoRemove} onClick={() => removeExisting(img)}>Odstrániť</button>
                  </div>
                ))}
                {photos.map((p, i) => (
                  <div key={p.url} className={s.photoTile}>
                    <img src={p.url} alt={p.file.name} />
                    <button type="button" className={s.photoRemove} onClick={() => removeNew(i)}>Odstrániť</button>
                  </div>
                ))}
                {photoCount < MAX_PHOTOS && (
                  <label
                    className={`${s.dropzone} ${dragOver ? s.dropzoneOver : ''}`}
                    onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={onDrop}
                  >
                    <Icon name="upload" size={28} />
                    <span className="small" style={{ fontWeight: 500 }}>Pretiahni fotky sem</span>
                    <span className="small muted">alebo klikni a vyber</span>
                    <input
                      type="file"
                      accept={PHOTO_TYPES.join(',')}
                      multiple
                      onChange={e => { addFiles(e.target.files); e.target.value = '' }}
                    />
                  </label>
                )}
              </div>
              {errors.photos && <span className="small" style={{ color: 'var(--coral-dark)' }}>{errors.photos}</span>}
            </section>

            <section className="panel" style={{ gap: 18 }}>
              <h3>Detaily</h3>
              <TextField label="Názov" maxLength={30} value={values.title} onChange={set('title')} error={errors.title} hint={`${values.title.length} / 30`} />
              <TextAreaField
                label="Popis"
                value={values.description}
                onChange={set('description')}
                error={errors.description}
                hint={`${values.description.trim().length} / 2000 · aspoň 30 znakov`}
                maxLength={2000}
              />
              <TextField label="Cena (€)" inputMode="decimal" value={values.price} onChange={set('price')} error={errors.price} placeholder="napr. 120" />
              <div className="stack" style={{ gap: 8 }}>
                <span className="small" style={{ fontWeight: 500 }}>Kategória</span>
                <div className={s.categoryRow} role="radiogroup" aria-label="Kategória">
                  {CATEGORIES.map(c => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={values.category === c}
                      className={`${s.categoryButton} ${values.category === c ? s.categoryButtonActive : ''}`}
                      onClick={() => setValues(v => ({ ...v, category: c }))}
                    >
                      {CATEGORY_LABELS[c]}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <div className={s.side}>
            <section className="panel" style={{ gap: 12 }}>
              <h3>Hmotnosť balíka</h3>
              <p className="small muted">Podľa hmotnosti vypočítame cenu dopravy Packeta, ktorú zaplatí kupujúci.</p>
              {WEIGHTS.map(w => (
                <OptionCard
                  key={w}
                  name="weight"
                  value={w}
                  checked={values.weight === w}
                  onChange={v => setValues(prev => ({ ...prev, weight: v as ItemWeight }))}
                  title={WEIGHT_LABELS[w]}
                  description={`Doprava ${formatPrice(SHIPPING_PRICES[w], true)}`}
                />
              ))}
            </section>
            <section className="panel" style={{ gap: 14 }}>
              {!isEdit && (
                <div className="row wrap" style={{ gap: 8 }}>
                  <span className="small muted">Po odoslaní:</span>
                  <Badge>Čaká na schválenie</Badge>
                </div>
              )}
              <Button type="submit" full disabled={saving || needsIban}>
                {saving ? 'Ukladám…' : isEdit ? 'Uložiť zmeny' : 'Odoslať na schválenie'}
              </Button>
              <ButtonLink to={item ? `/inzerat/${item.id}` : '/moje-inzeraty'} variant="ghost" full>Zrušiť</ButtonLink>
            </section>
          </div>
        </div>
      </fieldset>
    </form>
  )
}
