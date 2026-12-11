"""Open3D registration: pre-treatment intraoral scan -> anatomical model embedded in the CAD project (component 0).
Same anatomical surface on both sides (checked by PCA + extents in audit.json), so FPFH-RANSAC + point-to-plane ICP is
legitimate. No scaling (rigid only). Writes case_local/registration/{T_scan_to_cad.json, report.json}."""
import json, numpy as np, open3d as o3d
from pathlib import Path
R = Path(__file__).resolve().parents[1] / 'case_local'
out = R / 'registration'; out.mkdir(exist_ok=True)
def load(p, n):
    m = o3d.io.read_triangle_mesh(str(p)); m.remove_duplicated_vertices(); m.compute_vertex_normals()
    pc = m.sample_points_uniformly(n, use_triangle_normal=True); return m, pc
src_m, src = load(R / 'input/maxilla_pre.stl', 200000)
tgt_m, tgt = load(R / 'audit/comp_00.stl', 200000)
vs = 0.8
def prep(pc):
    d = pc.voxel_down_sample(vs); d.estimate_normals(o3d.geometry.KDTreeSearchParamHybrid(radius=vs * 2.5, max_nn=30))
    f = o3d.pipelines.registration.compute_fpfh_feature(d, o3d.geometry.KDTreeSearchParamHybrid(radius=vs * 6, max_nn=100)); return d, f
sd, sf = prep(src); td, tf = prep(tgt)
best = None
for seed in range(4):
    o3d.utility.random.seed(seed)
    r = o3d.pipelines.registration.registration_ransac_based_on_feature_matching(sd, td, sf, tf, True, vs * 1.5,
        o3d.pipelines.registration.TransformationEstimationPointToPoint(False), 3,
        [o3d.pipelines.registration.CorrespondenceCheckerBasedOnEdgeLength(0.9), o3d.pipelines.registration.CorrespondenceCheckerBasedOnDistance(vs * 1.5)],
        o3d.pipelines.registration.RANSACConvergenceCriteria(400000, 0.999))
    print('ransac', seed, round(r.fitness, 4), round(r.inlier_rmse, 4))
    if best is None or r.fitness > best.fitness: best = r
T = best.transformation
for thr in [2.0, 0.8, 0.3]:
    icp = o3d.pipelines.registration.registration_icp(src, tgt, thr, T, o3d.pipelines.registration.TransformationEstimationPointToPlane(),
        o3d.pipelines.registration.ICPConvergenceCriteria(max_iteration=200))
    T = icp.transformation; print('icp', thr, round(icp.fitness, 4), round(icp.inlier_rmse, 4))
srcT = o3d.geometry.PointCloud(src); srcT.transform(T)
d = np.asarray(srcT.compute_point_cloud_distance(tgt)); dback = np.asarray(tgt.compute_point_cloud_distance(srcT))
det = float(np.linalg.det(T[:3, :3]))
rep = dict(method='FPFH-RANSAC (voxel 0.8 mm) + point-to-plane ICP 2.0/0.8/0.3 mm, rigid, no scale',
           ransac_fitness=best.fitness, icp_fitness=icp.fitness, icp_inlier_rmse_mm=icp.inlier_rmse, det_R=det,
           scan_to_cad_mm=dict(median=float(np.median(d)), p95=float(np.percentile(d, 95)), p99=float(np.percentile(d, 99)), max=float(d.max())),
           cad_to_scan_mm=dict(median=float(np.median(dback)), p95=float(np.percentile(dback, 95)), max=float(dback.max())),
           frac_within_0_1mm=float((d < 0.1).mean()), frac_within_0_3mm=float((d < 0.3).mean()))
json.dump(dict(T_scan_to_cad=T.tolist()), open(out / 'T_scan_to_cad.json', 'w'), indent=1)
json.dump(rep, open(out / 'report.json', 'w'), indent=1); print(json.dumps(rep, indent=1)); print(np.round(T, 4))
