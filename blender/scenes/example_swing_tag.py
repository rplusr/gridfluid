"""An example for new scenes: a card tag with a punched hole, lying on a painted board. Shows every step in order."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from mockup_kit import Kit

k = Kit("Swing tag", surface="print")
k.artwork(width=.055, tilt=-90, at=(0, 0, .0012), corner=.004, hole=(.5, .08, .0026), thick=.0008)      # 55 mm wide, lying flat
k.match()

board = k.mat("Painted board", colour=(.33, .38, .36), rough=.62).vary(9, .06); board.bump(board.noise(900, 3), .00004)
k.box("Board", (0, 0, -.01), (3, 3, .02), board, edge=0)
cord = k.mat("Cotton cord", colour=(.62, .57, .48), rough=.9); cord.bump(cord.noise(2600, 2), .0001)
h = .055 * k.canvas[1] / k.canvas[0]; y = h / 2 - h * .08
k.tube("Cord", [(0, y, -.0002), (.001, y + .004, .0026), (.004, y + .016, .0011), (.012, y + .034, .0011), (.004, y + .05, .0024), (-.006, y + .034, .0011), (-.001, y + .012, .0018)], .0007, cord)
k.finish()
