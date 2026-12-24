"""Room layouts shared by the art board mock-ups and the tech test.

Rooms are 30 x 17 tiles. `solid` marks blocks; everything else shows the back wall.
Props are [atlas frame or animation, x, y] with the origin at bottom centre.
"""

CELL = dict(
    tiles='dungeon', ambient=0x34385c, hero=[190, 224], tier='rags',
    solid=['##############################'] * 2 + ['##..........................##'] * 12 + ['##############################'] * 3,
    props=[
        ['window_1', 128, 104], ['tally_0', 236, 116], ['ring_0', 66, 150], ['door_0', 408, 224], ['web_0', 47, 60],
        ['torch', 352, 132], ['bed_0', 92, 224], ['bucket_0', 150, 224], ['skeleton_0', 262, 224],
        ['stone_0', 292, 158], ['stone_4', 316, 158], ['stone_2', 292, 182], ['stone_6', 316, 182],
        ['barrel_0', 374, 224], ['grate_0', 210, 240], ['rat', 326, 224],
    ],
    lights=[[352, 106, 170, 0xffa050, 2.6, 26, 'flicker'], [142, 80, 130, 0x7aa8ff, 2.0, 22, ''],
            [215, 190, 130, 0x7aa8ff, 1.2, 26, ''], [190, 196, 64, 0xffd0a0, 1.5, 24, 'hero'], [408, 196, 60, 0xff8a38, 1.3, 12, 'flicker']],
    beam=[[112, 70], [146, 70], [262, 224], [170, 224]],
)

THRONE = dict(
    tiles='throne', ambient=0x4a4068, hero=[150, 208], tier='dawn',
    solid=['##############################'] + ['..............................'] * 12 +
          ['......................########'] + ['##############################'] * 3,
    props=[
        ['rose_0', 240, 124], ['column_0', 70, 224], ['column_0', 410, 208], ['banner', 130, 112], ['banner', 350, 112],
        ['throne_0', 368, 208], ['brazier', 26, 224], ['brazier', 304, 224], ['brazier', 450, 208],
    ],
    lights=[[26, 180, 130, 0xffa648, 2.4, 26, 'flicker'], [304, 180, 140, 0xffa648, 2.4, 26, 'flicker'],
            [450, 164, 120, 0xffa648, 2.2, 26, 'flicker'], [240, 78, 190, 0x9a86ff, 2.0, 34, ''],
            [150, 180, 110, 0xffdc90, 1.4, 24, 'hero']],
    beam=[[200, 90], [280, 90], [300, 224], [120, 224]],
)
THRONE['hero'] = [168, 224]
SCENES = dict(cell=CELL, throne=THRONE)
