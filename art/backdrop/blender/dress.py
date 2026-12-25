# armour + cloth = Doom; hides the skin. Saves doom.blend
import bpy,sys,os
S=sys.argv[-1]; sys.path.insert(0,S+'/blender'); from kit import *
bpy.ops.wm.open_mainfile(filepath=S+'/blender/armour.blend'); X=stuff(); D=bpy.data.objects
for n in ('tunic','cloak','mantle'):
    p=S+f'/blender/{n}.blend'
    if not os.path.exists(p): print('no',n); continue
    with bpy.data.libraries.load(p) as (a,b): b.objects=[n]
    o=b.objects[0]; link(o); o.name=n; mt=X['dusk' if n=='tunic' else 'wool']; o.data.materials.clear(); o.data.materials.append(mt); s=o.modifiers.new('s','SUBSURF'); s.levels=1; s.render_levels=2; t=o.modifiers.new('t','SOLIDIFY'); t.thickness=.006; t.offset=0
# his chest under the cloak: the body's own trunk, puffed out, with soft folds and a belt
o=D['hood']; o.modifiers.new('s','SUBSURF').render_levels=1; t=o.modifiers.new('t','SOLIDIFY'); t.thickness=.010; t.offset=0
import bmesh; from mathutils import noise
body=D['body']; dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(body.evaluated_get(dg)); me.transform(body.matrix_world); G={g.index:g.name for g in body.vertex_groups}
SKIN=(('chest',('hips','spine','chest','neck','clav.L','clav.R'),.010,.006,'tunic'),('legs',('hips','thigh.L','thigh.R'),.012,.009,'dusk'),('sleeves',('arm.L','arm.R','fore.L','fore.R'),.012,.003,'mail'))
for NM,GR,PUFF,FOLD,MT in SKIN:
    w=[sum(g.weight for g in v.groups if G[g.group] in GR) for v in body.data.vertices]
    bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[v for v in bm.verts if w[v.index]<.5],context='VERTS')
    for _ in range(5): bmesh.ops.smooth_vert(bm,verts=bm.verts,factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    bm.normal_update()
    for v in bm.verts: q=v.co; v.co=q+v.normal*(PUFF+FOLD*sin(q.x*34+q.z*30+noise.noise(q*5)*5)*(max(0,1-abs(q.z-.86)/.3) if NM=='chest' else 1))
    me2=bpy.data.meshes.new(NM); bm.to_mesh(me2); me2.materials.clear(); me2.materials.append(X[MT]); link(D.new(NM,me2)); me2.polygons.foreach_set('use_smooth',[True]*len(me2.polygons)); s=D[NM].modifiers.new('s','SUBSURF'); s.levels=s.render_levels=1
bpy.ops.wm.save_as_mainfile(filepath=S+'/blender/doom.blend')
