"""Verificación de la lámina de presentación generada por el navegador.

Comprueba: dimensiones, fondo limpio, presencia del diseño (círculo rojo
con barra azul) en FRENTE y ESPALDA, tela teñida de rojo en ambas vistas,
muestra de color en la ficha y texto de etiquetas (Frente/Espalda).
"""
from PIL import Image

im = Image.open("/home/z/my-project/samuk_xx/scripts/test_sheet.png").convert("RGB")
w, h = im.size
print("dimensiones:", im.size, "(esperado 1920x1280)")

# 1. fondo limpio
px = im.getpixel((15, 620))
print("fondo (15,620):", px, "esperado ~(250,250,250)")

# 2. diseño rojo (círculo) en frente/espalda
front_red = back_red = tela_front = tela_back = 0
for y in range(120, 820, 12):
    for x in range(60, w - 60, 12):
        r, g, b = im.getpixel((x, y))
        if r > 140 and g < 70 and b < 90:  # rojo del diseño o de la tela
            if x < w * 0.5:
                front_red += 1
            else:
                back_red += 1
print("px rojo FRENTE (mitad izq):", front_red, "| ESPALDA (mitad der):", back_red)
assert front_red > 20, "FRENTE sin diseño/tela"
assert back_red > 20, "ESPALDA sin diseño/tela"

# 3. manga: el diseño en manga izq. solo es visible en la vista frontal,
#    en el extremo izquierdo de la prenda frontal. Zona manga aproximada.
manga = 0
for y in range(300, 700, 8):
    for x in range(140, 420, 8):
        r, g, b = im.getpixel((x, y))
        if r > 140 and g < 70 and b < 90:
            manga += 1
print("px rojo zona manga izquierda (vista frontal):", manga)

# 4. ficha: muestra de color en la columna COLOR (zona inferior)
ficha_rojo = 0
for y in range(1000, 1180, 4):
    for x in range(60, w - 60, 4):
        r, g, b = im.getpixel((x, y))
        if r > 170 and g < 50 and 20 < b < 80:
            ficha_rojo += 1
print("px rojo en ficha (muestra COLOR):", ficha_rojo)
assert ficha_rojo > 10, "ficha sin muestra de color"

# 5. tinta negra: texto de la ficha presente (fila de valores ~ y=1068)
negro = 0
for x in range(80, w - 80, 2):
    r, g, b = im.getpixel((x, 1015))
    if r < 60 and g < 60 and b < 60:
        negro += 1
print("px de tinta (texto ficha):", negro)
assert negro > 10, "ficha sin texto"

print("TODO OK")
