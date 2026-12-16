"""Render a 15-second replay of the synthetic stdio trace. Requires Pillow."""
import json
import sys
from PIL import Image, ImageDraw, ImageFont

trace = json.load(sys.stdin)
def font(size):
    return ImageFont.truetype('DejaVuSansMono.ttf', size)

def frame(step, title, sub, rows):
    im = Image.new('RGB', (900, 650), '#101522')
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((24, 24, 876, 626), 22, fill='#171f30')
    d.text((50, 53), 'WINDWALKER / LOCAL MCP', font=font(23), fill='#7df0d0')
    d.text((50, 97), '15s replay · synthetic inputs · real tool output',font=font(16),fill='#b3bfd8')
    d.text((50, 162), title, font=font(32), fill='#ffffff')
    d.text((50, 218), sub, font=font(18), fill='#c4cde0')
    for i, (left, right, color) in enumerate(rows):
        y=282+i*76
        d.rounded_rectangle((49,y,851,y+61),12,fill='#252f44')
        d.text((69,y+18),left,font=font(17),fill='#f3f6ff')
        d.text((507,y+18),right,font=font(17),fill=color)
    for i in range(4):
        d.rounded_rectangle((50+200*i,574,240+200*i,581),3,fill='#7df0d0' if i<=step else '#384561')
    return im

mint,amber='#7df0d0','#ffd18a'
reason={'policy_review':'Quantity changed','missing_signal':'No reply'}
frames=[
 frame(0,'1 / Start with a sheet + replies','Request: confirm matching quantities by Friday.',[(s[:37], 'SUPPLIER MESSAGE',mint) for s in trace['raw']]),
 frame(1,'2 / Run the rules','Host proposes the plan; the local kernel evaluates it.',[('ww_plan','Save input + rule revision',mint),('ww_run','Evaluate each order',mint)]),
 frame(2,'3 / See what needs a decision','One match. Two cases for review.',[(r['entity_id'],reason.get(r.get('reason'),'Auto-confirmed'),amber if r['status']=='review' else mint) for r in trace['queue']]),
 frame(3,'4 / Finish after review','After a separate synthetic approval receipt:',[(r['entity_id'],f"{r['fields']['quantity']} units confirmed",mint) for r in trace['result']['records']]+[(i,'Deferred / not exported',amber) for i in trace['result']['deferred']]),
]
frames[0].save(sys.argv[1],save_all=True,append_images=frames[1:],duration=[3000,5000,4000,3000],loop=0)
