# film_code.py WID first last quality S : the pictures as one WebM video, FPS a second (48; with 24 every second one)
import bpy,sys,os
FPS=int(os.environ.get('FPS','48')); K=48//FPS
S=sys.argv[-1]; WID,F0,F1,CRF=int(sys.argv[-5]),int(sys.argv[-4]),int(sys.argv[-3]),sys.argv[-2]; IN=S+'/blender/out/png/'; sc=bpy.context.scene; sc.sequence_editor_create(); SE=sc.sequence_editor; st=(SE.strips if hasattr(SE,'strips') else SE.sequences).new_image('f',IN+f'{F0:04d}.png',1,1)
have=F0
for f in range(F0+K,F1+1,K): have=f if os.path.exists(IN+f'{f:04d}.png') else have; st.elements.append(f'{have:04d}.png') # a rough film repeats what it has
n=(F1-F0)//K+1; st.frame_final_duration=n; sc.frame_start=1; sc.frame_end=n; r=sc.render; r.resolution_x=WID//2*2; r.resolution_y=round(WID*1308/1740)//2*2; r.fps=FPS; st.transform.scale_x=st.transform.scale_y=1; sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'; r.use_sequencer=True
r.image_settings.file_format='FFMPEG'; m=r.ffmpeg; m.format='WEBM'; m.codec='WEBM'; m.audio_codec='NONE'; m.ffmpeg_preset='REALTIME' if CRF=='draft' else 'GOOD'; m.gopsize=48; m.constant_rate_factor='CUSTOM' if False else 'NONE'; m.video_bitrate=int(os.environ.get('RATE','4200')); m.maxrate=m.video_bitrate*2; m.minrate=0; m.buffersize=m.video_bitrate*2; r.filepath=S+'/art/out/film.webm'; bpy.ops.render.render(animation=True); print('film.webm',os.path.getsize(r.filepath)//1024,'KB')
