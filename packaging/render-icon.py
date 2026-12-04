#!/usr/bin/env python3
"""Export the owned vector icon using system librsvg and Cairo; no downloads."""
import ctypes
import ctypes.util
from pathlib import Path

root = Path(__file__).resolve().parent
rsvg = ctypes.CDLL(ctypes.util.find_library('rsvg-2'))
cairo = ctypes.CDLL(ctypes.util.find_library('cairo'))
gobject = ctypes.CDLL(ctypes.util.find_library('gobject-2.0'))

class Rectangle(ctypes.Structure):
    _fields_ = [('x', ctypes.c_double), ('y', ctypes.c_double),
                ('width', ctypes.c_double), ('height', ctypes.c_double)]

rsvg.rsvg_handle_new_from_file.argtypes = [ctypes.c_char_p, ctypes.c_void_p]
rsvg.rsvg_handle_new_from_file.restype = ctypes.c_void_p
rsvg.rsvg_handle_render_document.argtypes = [ctypes.c_void_p, ctypes.c_void_p,
                                           ctypes.POINTER(Rectangle), ctypes.c_void_p]
rsvg.rsvg_handle_render_document.restype = ctypes.c_int
cairo.cairo_image_surface_create.argtypes = [ctypes.c_int, ctypes.c_int, ctypes.c_int]
cairo.cairo_image_surface_create.restype = ctypes.c_void_p
cairo.cairo_create.argtypes = [ctypes.c_void_p]
cairo.cairo_create.restype = ctypes.c_void_p
cairo.cairo_surface_write_to_png.argtypes = [ctypes.c_void_p, ctypes.c_char_p]
cairo.cairo_surface_write_to_png.restype = ctypes.c_int
cairo.cairo_destroy.argtypes = [ctypes.c_void_p]
cairo.cairo_surface_destroy.argtypes = [ctypes.c_void_p]
gobject.g_object_unref.argtypes = [ctypes.c_void_p]

handle = rsvg.rsvg_handle_new_from_file(bytes(root / 'magentatv-tv-linux.svg'), None)
if not handle:
    raise SystemExit('ICON_VECTOR_LOAD_FAILED')
surface = cairo.cairo_image_surface_create(0, 256, 256)
context = cairo.cairo_create(surface)
try:
    if not rsvg.rsvg_handle_render_document(handle, context, ctypes.byref(Rectangle(0, 0, 256, 256)), None):
        raise SystemExit('ICON_VECTOR_RENDER_FAILED')
    if cairo.cairo_surface_write_to_png(surface, bytes(root / 'magentatv-tv-linux.png')):
        raise SystemExit('ICON_PNG_WRITE_FAILED')
finally:
    cairo.cairo_destroy(context)
    cairo.cairo_surface_destroy(surface)
    gobject.g_object_unref(handle)
