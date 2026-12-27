"""Voxel helpers: watertight smooth solids and signed distance fields from atlas meshes (pyvista/VTK + scipy)."""
import numpy as np, pyvista as pv, vtk, trimesh
from vtk.util.numpy_support import vtk_to_numpy
from scipy import ndimage

def pd(v, f):
    return pv.PolyData(np.asarray(v, float), np.c_[np.full(len(f), 3), f].ravel())

def solid(meshes, lo, hi, h):
    """bool array [x,y,z] : inside any of the (closed) meshes [(v,f), ...]"""
    n = np.ceil((np.asarray(hi) - lo) / h).astype(int) + 1; acc = np.zeros(n, bool)
    for v, f in meshes:
        st = vtk.vtkPolyDataToImageStencil(); st.SetInputData(pd(v, f)); st.SetOutputOrigin(*lo); st.SetOutputSpacing(h, h, h)
        st.SetOutputWholeExtent(0, n[0] - 1, 0, n[1] - 1, 0, n[2] - 1)
        im = vtk.vtkImageData(); im.SetOrigin(*lo); im.SetSpacing(h, h, h); im.SetDimensions(*[int(a) for a in n]); im.AllocateScalars(vtk.VTK_UNSIGNED_CHAR, 1)
        im.GetPointData().GetScalars().Fill(1)
        s = vtk.vtkImageStencil(); s.SetInputData(im); s.SetStencilConnection(st.GetOutputPort()); s.SetBackgroundValue(0); s.Update()
        acc |= vtk_to_numpy(s.GetOutput().GetPointData().GetScalars()).reshape(n[::-1]).transpose(2, 1, 0) > 0
    return acc

def sdf(inside, h, sigma=0.0):
    d = (ndimage.distance_transform_edt(~inside) - ndimage.distance_transform_edt(inside)).astype(np.float32)
    d -= np.where(d > 0, .5, -.5); d *= h
    return ndimage.gaussian_filter(d, sigma / h) if sigma else d

def iso(d, lo, h, level=0.0, smooth=0):
    g = pv.ImageData(dimensions=d.shape, spacing=(h, h, h), origin=lo); g["d"] = d.ravel(order="F")
    m = g.contour([level], scalars="d", method="flying_edges").triangulate()
    if smooth: m = m.smooth_taubin(n_iter=smooth, pass_band=0.05)
    f = m.faces.reshape(-1, 4)[:, 1:]; t = trimesh.Trimesh(m.points, f, process=True)
    if t.volume < 0: t.invert()
    return t

def sample(d, lo, h, p):
    return ndimage.map_coordinates(d, ((np.asarray(p) - lo) / h).T, order=1, mode="nearest")

def decimate(t, n):
    if len(t.faces) <= n: return t
    m = pd(t.vertices, t.faces).decimate_pro(1 - n / len(t.faces), preserve_topology=True) if False else pd(t.vertices, t.faces).decimate(1 - n / len(t.faces))
    return trimesh.Trimesh(m.points, m.faces.reshape(-1, 4)[:, 1:], process=True)
