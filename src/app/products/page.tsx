'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

type Product = {
  id: number
  title: string
  category: string
  price: string
  originalPrice: string | null
  image: string | null
  image_secondary: string | null
  colors: string[] | null
  status?: string
}

type Review = {
  id: number
  name: string
  rating: number
  comment: string
  date: string
}

function ProductsContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const categoryParam = searchParams.get('category') || 'Semua'
  const subCategoryParam = searchParams.get('sub') || 'Semua'
  const searchQuery = searchParams.get('search') || ''

  const [products, setProducts] = useState<Product[]>([])
  const [loadingProducts, setLoadingProducts] = useState(true)
  const [visibleCount, setVisibleCount] = useState(12)
  const [sortBy, setSortBy] = useState<'default' | 'price-asc' | 'price-desc'>('default')

  const [reviews, setReviews] = useState<Review[]>([])
  const [newName, setNewName] = useState('')
  const [newComment, setNewComment] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    setVisibleCount(12)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [categoryParam, subCategoryParam, searchQuery])

  useEffect(() => {
    const loadProducts = async () => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Gagal memuat produk', error.message)
        setProducts([])
      } else {
        const activeProducts = (data || []).filter((p: any) => p.status !== 'archived')

        setProducts(
          activeProducts.map((p: any) => ({
            id: p.id,
            title: p.title,
            category: p.category,
            price: p.price,
            originalPrice: p.original_price,
            image: p.image,
            image_secondary: p.image_secondary,
            colors: p.colors,
            status: p.status
          }))
        )
      }
      setLoadingProducts(false)
    }

    const loadReviews = async () => {
      const { data, error } = await supabase
        .from('reviews')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Gagal memuat ulasan', error.message)
        setReviews([])
      } else {
        setReviews(
          (data || []).map((r: any) => ({
            id: r.id,
            name: r.name,
            rating: r.rating,
            comment: r.comment,
            date: new Date(r.created_at).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric'
            })
          }))
        )
      }
    }

    const checkAdmin = async () => {
      const { data } = await supabase.auth.getSession()
      setIsAdmin(!!data.session)
    }

    loadProducts()
    loadReviews()
    checkAdmin()
  }, [])

  const baseCategories = [
    { name: 'Semua', value: 'Semua' },
    { name: 'Polosan', value: 'Polosan' },
    { name: 'Tas', value: 'Custom Tas' },
    { name: 'Merchandise', value: 'Custom Merchandise' }
  ]

  const customCategoriesSet = Array.from(
    new Set(
      products
        .map((p) => p.category)
        .filter(
          (cat) =>
            cat &&
            !['Oversized', 'Kaos', 'Topi', 'Hoodie', 'Custom Kaos', 'Custom Oversized', 'Custom Hoodie', 'Custom Topi', 'Polosan', 'Custom Tas', 'Custom Merchandise'].includes(cat)
        )
    )
  )

  const categoriesList = [
    ...baseCategories,
    ...customCategoriesSet.map((cat) => ({ name: cat, value: cat }))
  ]

  const polosanSubCategories = [
    { name: 'Semua Polosan', value: 'Semua' },
    { name: 'Kaos', value: 'Kaos' },
    { name: 'Oversized', value: 'Oversized' },
    { name: 'Hoodie', value: 'Hoodie' },
    { name: 'Topi', value: 'Topi' }
  ]

  const parsePriceNumber = (priceStr: string) => {
    const digits = (priceStr || '').replace(/[^\d]/g, '')
    return digits ? parseInt(digits, 10) : 0
  }

  const filteredProducts = products.filter((p) => {
    if (searchQuery) {
      return p.title.toLowerCase().includes(searchQuery.toLowerCase())
    }

    if (categoryParam === 'Semua') return true

    const cat = (p.category || '').toLowerCase()
    const title = (p.title || '').toLowerCase()

    if (categoryParam === 'Polosan') {
      const isPolosanGroup =
        cat.includes('kaos') ||
        cat.includes('oversized') ||
        cat.includes('oversize') ||
        cat.includes('hoodie') ||
        cat.includes('topi') ||
        cat.includes('polosan') ||
        title.includes('kaos') ||
        title.includes('oversize') ||
        title.includes('hoodie') ||
        title.includes('topi')

      if (!isPolosanGroup) return false

      if (subCategoryParam === 'Kaos') {
        return (cat.includes('kaos') || title.includes('kaos')) && !cat.includes('oversized') && !title.includes('oversize')
      }
      if (subCategoryParam === 'Oversized') {
        return cat.includes('oversized') || cat.includes('oversize') || title.includes('oversize')
      }
      if (subCategoryParam === 'Hoodie') {
        return cat.includes('hoodie') || title.includes('hoodie')
      }
      if (subCategoryParam === 'Topi') {
        return cat.includes('topi') || title.includes('topi')
      }

      return true
    }

    return p.category.toLowerCase() === categoryParam.toLowerCase()
  })

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    if (sortBy === 'price-asc') return parsePriceNumber(a.price) - parsePriceNumber(b.price)
    if (sortBy === 'price-desc') return parsePriceNumber(b.price) - parsePriceNumber(a.price)
    return 0
  })

  const displayedProducts = sortedProducts.slice(0, visibleCount)

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim() || !newComment.trim()) return

    const { data, error } = await supabase
      .from('reviews')
      .insert({ name: newName.trim(), rating: 5, comment: newComment.trim() })
      .select()
      .single()

    if (error || !data) {
      alert('Maaf, ulasan gagal dikirim. Coba lagi sebentar lagi.')
      return
    }

    const review: Review = {
      id: data.id,
      name: data.name,
      rating: data.rating,
      comment: data.comment,
      date: new Date(data.created_at).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      })
    }

    setReviews([review, ...reviews])
    setNewName('')
    setNewComment('')
    alert('Terima kasih! Ulasan Anda berhasil ditambahkan.')
  }

  const handleDeleteReview = async (id: number) => {
    if (!confirm('Hapus ulasan ini?')) return

    const { error } = await supabase.from('reviews').delete().eq('id', id)
    if (error) {
      alert('Gagal menghapus ulasan.')
      return
    }
    setReviews(reviews.filter((rev) => rev.id !== id))
  }

  return (
    <main className="min-h-screen bg-white text-black py-6 px-3 md:px-10 selection:bg-black selection:text-white">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Kategori Utama Horizontal Scroll */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-zinc-100">
          {categoriesList.map((cat, idx) => {
            const isActive = categoryParam.toLowerCase() === cat.value.toLowerCase()
            return (
              <button
                key={idx}
                onClick={() => router.push(`/products?category=${encodeURIComponent(cat.value)}&sub=Semua`)}
                className={`whitespace-nowrap px-4 py-2 text-xs font-bold uppercase transition cursor-pointer ${
                  isActive
                    ? 'text-black border-b-2 border-black -mb-[9px]'
                    : 'text-zinc-500 hover:text-black'
                }`}
              >
                {cat.name}
              </button>
            )
          })}
        </div>

        {/* SUB-KATEGORI KHUSUS POLOSAN */}
        {categoryParam === 'Polosan' && (
          <div className="flex items-center gap-2 overflow-x-auto pb-2 pt-1 bg-zinc-50 px-4 py-2.5 rounded-2xl border border-zinc-200/60">
            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 mr-2">Filter Polosan:</span>
            {polosanSubCategories.map((sub, idx) => {
              const isSubActive = subCategoryParam.toLowerCase() === sub.value.toLowerCase()
              return (
                <button
                  key={idx}
                  onClick={() => router.push(`/products?category=Polosan&sub=${encodeURIComponent(sub.value)}`)}
                  className={`whitespace-nowrap px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase transition cursor-pointer ${
                    isSubActive
                      ? 'bg-black text-white shadow'
                      : 'bg-white text-zinc-700 hover:bg-zinc-200 border border-zinc-200'
                  }`}
                >
                  {sub.name}
                </button>
              )
            })}
          </div>
        )}

        {/* Header Kategori & Sortir */}
        <div className="flex flex-wrap justify-between items-baseline gap-3 pt-2">
          <h1 className="text-xl md:text-3xl font-black uppercase tracking-tight text-zinc-900">
            {searchQuery
              ? `Pencarian: "${searchQuery}"`
              : `${categoryParam} ${subCategoryParam !== 'Semua' ? `> ${subCategoryParam}` : ''}`}
          </h1>
          <div className="flex items-center gap-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'default' | 'price-asc' | 'price-desc')}
              className="bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-1.5 text-xs font-bold text-zinc-800 focus:outline-none cursor-pointer"
            >
              <option value="default">Urutan: Terbaru</option>
              <option value="price-asc">Harga: Terendah ke Tertinggi</option>
              <option value="price-desc">Harga: Tertinggi ke Terendah</option>
            </select>
            <span className="text-xs font-bold text-zinc-400">
              Menampilkan {displayedProducts.length} dari {filteredProducts.length} Produk
            </span>
          </div>
        </div>

        {/* Grid Katalog Produk */}
        <div className="space-y-6">
          {loadingProducts ? (
            <div className="py-24 text-center">
              <p className="text-xs font-bold text-zinc-400 tracking-wider">Memuat produk...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-24 text-center space-y-2 bg-zinc-50 rounded-2xl">
              <span className="text-3xl">📦</span>
              <h4 className="font-bold text-zinc-800 text-xs uppercase">Belum ada produk untuk kategori ini.</h4>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-6">
                {displayedProducts.map((prod, index) => {
                  const shouldLazyLoad = index >= 8
                  return (
                    <Link
                      key={prod.id}
                      href={`/products/${prod.id}`}
                      className="group bg-white flex flex-col justify-between cursor-pointer space-y-2 pb-3"
                    >
                      <div className="relative aspect-square bg-zinc-100 rounded-xl overflow-hidden border border-zinc-100">
                        {prod.image && (
                          <img
                            src={prod.image}
                            alt={prod.title}
                            loading={shouldLazyLoad ? 'lazy' : 'eager'}
                            decoding="async"
                            className={`w-full h-full object-cover group-hover:scale-105 transition duration-500 ease-out ${
                              prod.image_secondary ? 'group-hover:opacity-0 absolute inset-0' : ''
                            }`}
                          />
                        )}
                        {prod.image_secondary && (
                          <img
                            src={prod.image_secondary}
                            alt={`${prod.title} 2`}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover opacity-0 group-hover:opacity-100 transition duration-500 ease-out absolute inset-0"
                          />
                        )}
                        <span className="absolute top-2 left-2 bg-black text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider z-10">
                          {prod.category}
                        </span>
                      </div>

                      <div className="space-y-1.5 px-0.5">
                        {prod.colors && Array.isArray(prod.colors) && prod.colors.length > 0 && (
                          <div className="flex items-center gap-1.5 py-0.5">
                            {prod.colors.map((hex: string, i: number) => (
                              <span
                                key={i}
                                className="w-3 h-3 rounded-full border border-zinc-300 shadow-sm"
                                style={{ backgroundColor: hex }}
                                title={hex}
                              />
                            ))}
                          </div>
                        )}

                        <h4 className="font-semibold text-xs md:text-sm text-zinc-900 line-clamp-2 leading-tight group-hover:underline">
                          {prod.title}
                        </h4>

                        <div className="flex items-baseline gap-2 pt-0.5">
                          <span className="text-xs md:text-sm font-black text-zinc-950">{prod.price}</span>
                          {prod.originalPrice && (
                            <span className="text-[10px] text-zinc-400 line-through font-medium">
                              {prod.originalPrice}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <div className="flex items-center gap-1 text-[10px] text-zinc-500 font-bold">
                            <span className="text-yellow-500">★</span> 4.8
                          </div>
                          <span className="bg-zinc-900 group-hover:bg-black text-white text-[9px] font-bold px-2.5 py-1.5 rounded-lg uppercase tracking-wider transition">
                            DETAIL ➔
                          </span>
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>

              {visibleCount < filteredProducts.length && (
                <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 12)}
                    className="bg-zinc-900 hover:bg-black text-white text-xs font-bold px-6 py-2.5 rounded-xl uppercase tracking-wider transition cursor-pointer"
                  >
                    Muat Lebih Banyak ({filteredProducts.length - visibleCount} lagi)
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredProducts.length)}
                    className="bg-white hover:bg-zinc-100 text-zinc-800 border border-zinc-300 text-xs font-bold px-5 py-2.5 rounded-xl uppercase tracking-wider transition cursor-pointer"
                  >
                    Tampilkan Semua
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Rekomendasi Produk Lainnya */}
        {products.length > 0 && (
          <div className="border-t border-zinc-200 pt-12 space-y-5 mt-14">
            <h3 className="text-xs md:text-sm font-black uppercase tracking-widest text-zinc-900">
              Rekomendasi Produk Lainnya
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5">
              {products.slice(0, 4).map((rec) => (
                <Link
                  key={`rec-${rec.id}`}
                  href={`/products/${rec.id}`}
                  className="group bg-zinc-50 hover:bg-zinc-100 rounded-xl p-2.5 border border-zinc-200/70 transition space-y-2"
                >
                  <div className="aspect-square bg-white rounded-lg overflow-hidden">
                    {rec.image && (
                      <img
                        src={rec.image}
                        alt={rec.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-zinc-900 line-clamp-1">{rec.title}</p>
                    <p className="text-xs font-black text-zinc-700">{rec.price}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Ulasan Pelanggan */}
        <div className="border-t border-zinc-200 pt-16 space-y-8 mt-20">
          <h3 className="text-xs md:text-sm font-black uppercase tracking-widest text-zinc-900">
            Ulasan Pelanggan ({reviews.length})
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4 max-h-[380px] overflow-y-auto pr-2">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-zinc-50 p-4 rounded-xl border border-zinc-200/60 flex justify-between items-start gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-zinc-900">{rev.name}</span>
                      <span className="text-[10px] text-zinc-400">{rev.date}</span>
                    </div>
                    <div className="text-yellow-500 text-[10px]">★★★★★</div>
                    <p className="text-xs text-zinc-700">{rev.comment}</p>
                  </div>
                  {isAdmin && (
                    <button
                      onClick={() => handleDeleteReview(rev.id)}
                      className="text-red-500 text-xs font-bold p-1 hover:bg-red-50 rounded cursor-pointer"
                    >
                      🗑️
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddReview}
              className="bg-zinc-50 p-6 rounded-xl border border-zinc-200/60 space-y-3 text-xs"
            >
              <h4 className="font-bold text-zinc-900 uppercase">Tulis Ulasan Anda</h4>
              <input
                type="text"
                placeholder="Nama Anda"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={60}
                className="w-full bg-white border border-zinc-300 rounded-lg p-2.5 font-medium text-black focus:outline-none"
                required
              />
              <textarea
                rows={2}
                placeholder="Bagaimana pengalaman Anda berbelanja di DSCPL WEAR?"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                maxLength={500}
                className="w-full bg-white border border-zinc-300 rounded-lg p-2.5 font-medium text-black focus:outline-none resize-none"
                required
              ></textarea>
              <button
                type="submit"
                className="w-full bg-zinc-900 hover:bg-black text-white font-bold py-2.5 rounded-lg uppercase tracking-wider transition cursor-pointer"
              >
                Kirim Ulasan
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  )
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white text-black flex items-center justify-center text-xs font-bold">
          Memuat halaman...
        </div>
      }
    >
      <ProductsContent />
    </Suspense>
  )
}