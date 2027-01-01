Картинки сцены (`scene/*.webp`) отрисованы этими скриптами в Blender (`pip install bpy opencv-python-headless`).
Персонажи собраны из моделей MakeHuman (результат CC0), места построены кодом в `place.py`. Пути к моделям и папке вывода заданы в начале `human.py`.

    python human.py stud_m half -34 800 900 24 105   # имя, выражение, поворот, размер, качество, объектив
    python place.py canteen 1600 900 28
    python export.py                                  # живописный фильтр и webp в scene/

Места тем и то, какая часть картинки видна над головами, заданы в `js/scene.js` (`PLACES`, `VIEWS`).
