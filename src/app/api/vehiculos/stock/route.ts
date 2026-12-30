import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { SITE_URL } from '@/lib/negocio'
import { esPrecioUSD, formatPricePublico, PRECIO_MINIMO_ARS } from '@/lib/utils'

// Endpoint público para el chatbot de n8n
// GET /api/vehiculos/stock
// Query params opcionales: marca, tipo, estado, precioMax, anioMin

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)

    const where: Record<string, unknown> = { activo: true, estadoStock: { not: 'vendido' } }

    if (searchParams.get('marca')) where.marca = { contains: searchParams.get('marca'), mode: 'insensitive' }
    if (searchParams.get('tipo')) where.tipo = searchParams.get('tipo')
    if (searchParams.get('estado')) where.estado = searchParams.get('estado')
    if (searchParams.get('precioMax')) where.precio = { gte: PRECIO_MINIMO_ARS, lte: parseFloat(searchParams.get('precioMax')!) }
    if (searchParams.get('anioMin')) where.anio = { gte: parseInt(searchParams.get('anioMin')!) }

    const vehiculos = await prisma.vehiculo.findMany({
      where,
      orderBy: [{ destacado: 'desc' }, { precio: 'asc' }],
      select: {
        id: true,
        marca: true,
        modelo: true,
        anio: true,
        precio: true,
        precioCDO: true,
        precioEntrega: true,
        cuotaX12: true,
        kilometraje: true,
        tipo: true,
        estado: true,
        estadoStock: true,
        color: true,
        transmision: true,
        combustible: true,
        descripcion: true,
        destacado: true,
        imagenes: true,
      },
    })

    // Formato amigable para el AI Agent
    const vehiculosFormateados = vehiculos.map((v) => {
      let imagenes: string[] = []
      try {
        imagenes = JSON.parse(v.imagenes || '[]')
      } catch {
        imagenes = []
      }

      return {
        id: v.id,
        nombre: `${v.marca} ${v.modelo} ${v.anio}`,
        // precio 0 = sin precio cargado: el bot no debe decir "$0"
        precio: v.precio || null,
        moneda: esPrecioUSD(v.precio) ? 'USD' : 'ARS',
        precioTexto: esPrecioUSD(v.precio) ? formatPricePublico(v.precio) : formatearPrecio(v.precio),
        precioCDO: v.precioCDO,
        precioCDOTexto: v.precioCDO ? formatearPrecio(v.precioCDO) : null,
        precioEntrega: v.precioEntrega,
        precioEntregaTexto: v.precioEntrega ? formatearPrecio(v.precioEntrega) : null,
        cuotaX12: v.cuotaX12,
        cuotaX12Texto: v.cuotaX12 ? formatearPrecio(v.cuotaX12) : null,
        // Los usados se cargan sin km (0 = sin dato): el bot no debe decir "0 km"
        kilometraje: v.kilometraje || null,
        kilometrajeTexto: v.kilometraje ? `${v.kilometraje.toLocaleString('es-AR')} km` : 'A consultar',
        tipo: v.tipo,
        estado: v.estado,
        estadoStock: v.estadoStock,
        color: v.color,
        transmision: v.transmision,
        combustible: v.combustible,
        descripcion: v.descripcion || '',
        destacado: v.destacado,
        // Sin fotos la ficha da 404 (está oculta en la web) → el bot no debe mandar el link
        tieneFotos: imagenes.length > 0,
        urlDetalle: imagenes.length > 0 ? `${SITE_URL}/catalogo/${v.id}` : null,
        imagenPrincipal: imagenes[0] || null,
        imagenes: imagenes,
      }
    })

    // Resumen del stock
    const precios = vehiculos.map((v) => v.precio).filter((p) => p >= PRECIO_MINIMO_ARS)
    const resumen = {
      total: vehiculos.length,
      nuevos: vehiculos.filter((v) => v.estado === 'nuevo').length,
      usados: vehiculos.filter((v) => v.estado === 'usado').length,
      precioMinimo: precios.length > 0 ? formatearPrecio(Math.min(...precios)) : null,
      precioMaximo: precios.length > 0 ? formatearPrecio(Math.max(...precios)) : null,
    }

    return NextResponse.json({
      ok: true,
      resumen,
      vehiculos: vehiculosFormateados,
    })
  } catch (error) {
    console.error('Error fetching stock:', error)
    return NextResponse.json({ ok: false, error: 'Error al obtener stock' }, { status: 500 })
  }
}

function formatearPrecio(precio: number): string {
  if (precio <= 0) return 'Consultar precio'
  if (precio >= 1000000) {
    return `$${(precio / 1000000).toFixed(1).replace('.0', '')} millones`
  }
  return `$${precio.toLocaleString('es-AR')}`
}
