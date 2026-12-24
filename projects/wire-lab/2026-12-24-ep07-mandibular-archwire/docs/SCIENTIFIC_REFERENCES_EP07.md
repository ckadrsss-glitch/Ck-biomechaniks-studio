# EP07 MANDIBULAR ARCHWIRE — источники и решения (подготовка)

## Проверенные источники (запись открыта)
| Источник | Проверка |
| --- | --- |
| Archambault A, Lacoursiere R, Badawi H, Major PW, Carey J. Torque expression in stainless steel orthodontic brackets. A systematic review. Angle Orthod. 2010;80(1):201–210. doi:10.2319/080508-352.1 · PMID 19852662 · PMC8978750 | PubMed esummary, 2026-12-24 |
| Tepedino M, Paiella G, Iancu Potrubacz M, Monaco A, Gatto R, Chimenti C. Dimensional variability of orthodontic slots and archwires: an analysis of torque expression and clinical implications. Prog Orthod. 2020;21(1):32. doi:10.1186/s40510-020-00333-5 · PMID 32924097 · PMC7487281 | PMC esummary, 2026-12-24 |
| Раздаточный материал автора: «Wire bending — First Order Bend» и «Mandibular arch» (`handout/`) | фото автора, 2026-12-24 |

## Не проверено (нет доступа)
- Tweed Foundation, Chapter 19, Standard Edgewise, с. 493–495 — сайт перенаправляет на закрытый домен; текст не открыт.
- Williams Orthodontic Seminars — Fabrication of Archwires With and Without Torque — не найдено в доступных источниках.
- Геометрия Arch Forming Torquing Turret — в каталогах Ormco, TP Orthodontics, Hu-Friedy, American Orthodontics не найдена; **ждём STL/фото Turret от автора**.

## Раздаточный материал (дословно, нижняя дуга)
- First Order Bend, Lower Arch Wire: wire lies just inside line; cuspid curvature: cuspid area is over line; 1st bicuspid offset: 1st & 2nd bicuspid area is outside and tangent to line; 1st molar offset: end of wire lies just inside #1 on card.
- Mandibular arch: incisal curvature slightly flattened; cuspid curvature; 1st molar offset distal to 2nd premolar. 3rd order — ideal: 7° active lingual crown torque at incisors; Cuspid −12°; Posteriors −20°.
- Материалы раздатки: Bon Will Hawley arch card, Turret .0215″×.028″ arch wire, Tweed plier, glass slab, arch forming plier.

## Решения автора (2026-12-24)
1. Turret — автор пришлёт STL/фото; конструкцию не придумываем.
2. Проволока — SS 0.019×0.025″ (по ТЗ), хотя в раздатке .0215×.028″. Исходные 7° — только номинальный угол паза Turret под это сечение (подтвердить по модели Turret); не утверждать, что 7° возникает от люфта в пазу.
3. Зоны торка — как в раздатке: резцы 7° · клыки 12° · все боковые (премоляры и моляры) 20° (lingual crown torque). Отличие от ТЗ (первые премоляры 12°) снято решением автора.

## EP07 CORRECTION (ТЗ автора, 2026-12-24) — что меняется
- **Зоны торка — по корректирующему ТЗ** (заменяют пункт 3 выше): резцы 7°; клыки и первые премоляры 7°+5° = 12°;
  вторые премоляры и моляры 12°+8° = 20° (lingual crown torque). Это **остаточные геометрические** углы сечения дуги на
  3D-модели. Перекрут щипцами показан как схематичный запас на пружинение (OVERTWIST 0.3 — **SCHEMATIC**, не измерен);
  поворот на 5° не оставляет 5° — так и не утверждаем.
- **Turret:** у STL v1 дно пазов плоское (0°). Автор: TASK 60-841 подтверждает 7°/12° только для паза .018″;
  совместимость 0.019×0.025″ с пазом .021″ под 7° не подтверждена. Поэтому: дуга формируется в пазу 0° (паз #3,
  0.0216″), 7° у резцов задаются отдельной операцией щипцами с контролем угла. На экране — «GROOVE 0.0216″ · 0° FLOOR».
- **TASK 60-841 (American Orthodontics):** страницы americanortho.com отвечают 403 на автоматический запрос — каталог
  не открыт, **не проверено**; опираемся на слова автора и не выводим это на экран.
- **Пружинение после Turret** (C_SB 0.65 и угол обкатки 60°) — **SCHEMATIC**: подобраны, чтобы дуга после
  изгибов первого порядка легла в пазы демо-модели, не измерены.
- **Люфт в пазу:** номинальный торсионный люфт 0.019×0.025″ в пазу 0.022″ (острые кромки) ≈ 7.2° (`playAngle`, геометрия,
  не источник). 7° у резцов — в пределах люфта: по геометрии экспрессия у резцов может быть близка к нулю (тема — экспрессия торка в стальных брекетах, систематический обзор Archambault 2010; открыта только запись, выводы здесь не цитируются). На экране — только «EXPRESSION LIMITED BY SLOT PLAY» и
  «NO GUARANTEED TOOTH MOVEMENT», без чисел. В клинике сечение в пазах ограничено люфтом (ILLUSTRATIVE).
- **Карта (Bonwill–Hawley STYLE):** линия построена по демо-модели (`tools/design7.py`), а не по стандартной карте —
  подпись «ARCH CARD · FITTED TO THE DEMO MODEL».

## Коррекция 2 (V2)
- Базовый торк: дно паза 0.022″ в STL v1 автора плоское (0°) — поэтому базовые 7° на экране получаются щипцами и
  подтверждаются измерением (0.0° → 7.0°), а не выбором паза. Номинальный торк пазов TASK 60-841 по-прежнему не
  проверен (страница производителя не открылась).
- Последовательность прогрессивного торка (7° → +5° → +8°) — по ТЗ автора и его раздатке; материалы Tweed Foundation
  и глава Standard Edgewise в сессии не открывались, ссылок на них в ролике нет.
- Способ измерения (губки щипцов плоско на гранях, вид вдоль оси, шкала от плоскости дуги) — геометрическая
  демонстрация на модели; угол под нагрузкой (перекрут) — SCHEMATIC, без числа на экране.
