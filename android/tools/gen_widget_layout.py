"""
Defter Widget Ailesi için tüm vektör drawable'ları, 4 farklı widget XML layout'unu,
appwidget-provider tanımlarını ve string kaynaklarını üretir.
ÖNEMLİ: RemoteViews içinde <View> etiketi yasaktır (@RemoteView anotasyonu yoktur ve
InflateException fırlatır). Tüm ayırıcı çizgiler ve boşluklar <FrameLayout> veya <TextView> kullanır.
"""
import os

BASE = r'c:\Users\90536\Desktop\PROJELERİM\Kendi\planner\android\app\src\main\res'
DRAWABLE_DIR = os.path.join(BASE, 'drawable')
LAYOUT_DIR = os.path.join(BASE, 'layout')
XML_DIR = os.path.join(BASE, 'xml')
VALUES_DIR = os.path.join(BASE, 'values')

for d in (DRAWABLE_DIR, LAYOUT_DIR, XML_DIR, VALUES_DIR):
    os.makedirs(d, exist_ok=True)


def write_xml(path: str, content: str) -> None:
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(content.strip() + '\n')


# ---------------------------------------------------------------------------
# 1. Renkler ve 12 Pigment (10 Ders rengi + Varsayılan Lacivert + Sınav Kırmızısı)
# ---------------------------------------------------------------------------
PIGMENTS = [
    ('0', '#B5452F', '#F6E3DF'),   # Kiremit
    ('1', '#B97708', '#F8EDD8'),   # Hardal
    ('2', '#667626', '#EBF0DC'),   # Zeytin
    ('3', '#2E7A5B', '#DEF0E8'),   # Çam
    ('4', '#1F6F85', '#DCEEF3'),   # Petrol
    ('5', '#34569B', '#E1E8F6'),   # Lacivert
    ('6', '#8C4A6B', '#F1E2EA'),   # Erik
    ('7', '#85603F', '#F0E7DF'),   # Kahve
    ('8', '#5E6B73', '#E5E9EC'),   # Kurşun
    ('9', '#B04A6A', '#F6E2E9'),   # Gül
    ('10', '#2B3A55', '#E3E7EF'),  # Mürekkep (varsayılan)
    ('11', '#C4553F', '#F8E3DE'),  # Kenar Kırmızısı (sınav/vurgu)
]

write_xml(
    os.path.join(VALUES_DIR, 'widget_colors.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="widget_paper">#F4F1E8</color>
    <color name="widget_surface">#FAF8F2</color>
    <color name="widget_surface_alt">#EDE9DC</color>
    <color name="widget_ink">#1D2433</color>
    <color name="widget_ink_muted">#5A606E</color>
    <color name="widget_ink_faint">#A8A498</color>
    <color name="widget_rule">#D5D0C1</color>
    <color name="widget_rule_strong">#B8B2A0</color>
    <color name="widget_margin_red">#C4553F</color>
    <color name="widget_green">#2E6F4E</color>
    <color name="widget_amber">#9E6306</color>
    <color name="widget_on_pill">#FFFFFF</color>
</resources>""",
)

# ---------------------------------------------------------------------------
# 2. Ortak Arka Plan ve Rozet Drawable'ları
# ---------------------------------------------------------------------------
write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_bg.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="@color/widget_paper" />
    <stroke android:width="1dp" android:color="@color/widget_rule_strong" />
    <corners android:radius="16dp" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_footer_bg.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="@color/widget_surface" />
    <stroke android:width="1dp" android:color="@color/widget_rule_strong" />
    <corners android:radius="10dp" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_row_card.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="@color/widget_surface" />
    <stroke android:width="1dp" android:color="@color/widget_rule" />
    <corners android:radius="8dp" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_btn_outline.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="@color/widget_surface" />
    <stroke android:width="1dp" android:color="@color/widget_rule_strong" />
    <corners android:radius="6dp" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_btn_ink.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="@color/widget_ink" />
    <corners android:radius="6dp" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_btn_attend_active.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#2E6F4E" />
    <corners android:radius="6dp" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_btn_absent_active.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#B5452F" />
    <corners android:radius="6dp" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_today.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="@color/widget_margin_red" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_selected_day_badge.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="@color/widget_ink" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_cell_normal.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="@color/widget_surface" />
    <stroke android:width="0.7dp" android:color="@color/widget_rule" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_cell_other.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#ECE8DA" />
    <stroke android:width="0.7dp" android:color="@color/widget_rule" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_cell_today.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#FDF6F3" />
    <stroke android:width="1.5dp" android:color="@color/widget_margin_red" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_cell_selected.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#E8E2D0" />
    <stroke android:width="1.5dp" android:color="@color/widget_ink" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_status_ok.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#DFECE5" />
    <stroke android:width="1dp" android:color="#2E6F4E" />
    <corners android:radius="5dp" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_status_warn.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#F8EDD8" />
    <stroke android:width="1dp" android:color="#B97708" />
    <corners android:radius="5dp" />
</shape>""",
)

write_xml(
    os.path.join(DRAWABLE_DIR, 'widget_status_danger.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#F6E3DF" />
    <stroke android:width="1dp" android:color="#B5452F" />
    <corners android:radius="5dp" />
</shape>""",
)

for idx, solid, soft in PIGMENTS:
    write_xml(
        os.path.join(DRAWABLE_DIR, f'widget_pill_{idx}.xml'),
        f"""<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="{solid}" />
    <corners android:radius="3dp" />
</shape>""",
    )
    write_xml(
        os.path.join(DRAWABLE_DIR, f'widget_pill_soft_{idx}.xml'),
        f"""<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="{soft}" />
    <stroke android:width="1dp" android:color="{solid}" />
    <corners android:radius="3dp" />
</shape>""",
    )

# ---------------------------------------------------------------------------
# 3. WIDGET 1: Defter · Aylık Ajanda (5x4) -> layout/widget_month.xml
#    - Alt şerit kaldırıldı; tüm alan 6x7 aylık takvim ızgarasına ayrıldı
#    - Her gün kutusunda 6 adet renkli şerit yuvası (bar_rc0..bar_rc5) var (+2 gizlemesi yok!)
#    - Herhangi bir gün kutusuna dokununca uygulamada doğrudan o günü açar
# ---------------------------------------------------------------------------
L = []
a = L.append
a('<?xml version="1.0" encoding="utf-8"?>')
a('<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"')
a('    android:id="@+id/widget_root"')
a('    android:layout_width="match_parent"')
a('    android:layout_height="match_parent"')
a('    android:background="@drawable/widget_bg"')
a('    android:orientation="vertical"')
a('    android:padding="5dp">')
a('')
a('    <!-- Üst Başlık Çubuğu -->')
a('    <LinearLayout')
a('        android:layout_width="match_parent"')
a('        android:layout_height="28dp"')
a('        android:gravity="center_vertical"')
a('        android:orientation="horizontal"')
a('        android:paddingBottom="2dp">')
a('        <FrameLayout')
a('            android:layout_width="3dp"')
a('            android:layout_height="18dp"')
a('            android:background="@color/widget_margin_red" />')
a('        <TextView')
a('            android:id="@+id/widget_title"')
a('            android:layout_width="0dp"')
a('            android:layout_height="match_parent"')
a('            android:layout_weight="1"')
a('            android:gravity="center_vertical"')
a('            android:includeFontPadding="false"')
a('            android:paddingStart="6dp"')
a('            android:singleLine="true"')
a('            android:text="Defter · Ay"')
a('            android:textColor="@color/widget_ink"')
a('            android:textSize="14sp"')
a('            android:textStyle="bold" />')
a('        <TextView')
a('            android:id="@+id/widget_today_btn"')
a('            android:layout_width="wrap_content"')
a('            android:layout_height="22dp"')
a('            android:layout_marginEnd="4dp"')
a('            android:background="@drawable/widget_btn_outline"')
a('            android:gravity="center"')
a('            android:includeFontPadding="false"')
a('            android:paddingStart="7dp"')
a('            android:paddingEnd="7dp"')
a('            android:text="Bugün"')
a('            android:textColor="@color/widget_ink"')
a('            android:textSize="9.5sp"')
a('            android:textStyle="bold" />')
a('        <TextView')
a('            android:id="@+id/widget_prev"')
a('            android:layout_width="25dp"')
a('            android:layout_height="22dp"')
a('            android:layout_marginEnd="3dp"')
a('            android:background="@drawable/widget_btn_outline"')
a('            android:gravity="center"')
a('            android:includeFontPadding="false"')
a('            android:text="‹"')
a('            android:textColor="@color/widget_ink"')
a('            android:textSize="15sp"')
a('            android:textStyle="bold" />')
a('        <TextView')
a('            android:id="@+id/widget_next"')
a('            android:layout_width="25dp"')
a('            android:layout_height="22dp"')
a('            android:layout_marginEnd="4dp"')
a('            android:background="@drawable/widget_btn_outline"')
a('            android:gravity="center"')
a('            android:includeFontPadding="false"')
a('            android:text="›"')
a('            android:textColor="@color/widget_ink"')
a('            android:textSize="15sp"')
a('            android:textStyle="bold" />')
a('        <TextView')
a('            android:id="@+id/widget_add"')
a('            android:layout_width="25dp"')
a('            android:layout_height="22dp"')
a('            android:background="@drawable/widget_btn_ink"')
a('            android:gravity="center"')
a('            android:includeFontPadding="false"')
a('            android:text="+"')
a('            android:textColor="@color/widget_on_pill"')
a('            android:textSize="14sp"')
a('            android:textStyle="bold" />')
a('    </LinearLayout>')
a('')
a('    <!-- Hafta Günleri Başlığı -->')
a('    <LinearLayout')
a('        android:layout_width="match_parent"')
a('        android:layout_height="14dp"')
a('        android:orientation="horizontal">')
for idx_w, wname in enumerate(('Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cts', 'Paz')):
    wcolor = '@color/widget_margin_red' if idx_w >= 5 else '@color/widget_ink_muted'
    a('        <TextView')
    a('            android:layout_width="0dp"')
    a('            android:layout_height="match_parent"')
    a('            android:layout_weight="1"')
    a('            android:gravity="center"')
    a('            android:includeFontPadding="false"')
    a(f'            android:text="{wname}"')
    a(f'            android:textColor="{wcolor}"')
    a('            android:textSize="8.5sp"')
    a('            android:textStyle="bold" />')
a('    </LinearLayout>')
a('')
a('    <!-- 6x7 Aylık Takvim Izgarası (Her gün kutusunda 6 şerit yuvası) -->')
for r in range(6):
    a('    <LinearLayout')
    a('        android:layout_width="match_parent"')
    a('        android:layout_height="0dp"')
    a('        android:layout_weight="1"')
    a('        android:orientation="horizontal">')
    for c in range(7):
        a('        <LinearLayout')
        a(f'            android:id="@+id/cell_{r}{c}"')
        a('            android:layout_width="0dp"')
        a('            android:layout_height="match_parent"')
        a('            android:layout_weight="1"')
        a('            android:background="@drawable/widget_cell_normal"')
        a('            android:orientation="vertical"')
        a('            android:paddingStart="1dp"')
        a('            android:paddingEnd="1dp"')
        a('            android:paddingTop="1dp"')
        a('            android:paddingBottom="1dp">')
        a('            <TextView')
        a(f'                android:id="@+id/day_{r}{c}"')
        a('                android:layout_width="14dp"')
        a('                android:layout_height="12dp"')
        a('                android:layout_gravity="center_horizontal"')
        a('                android:gravity="center"')
        a('                android:includeFontPadding="false"')
        a('                android:singleLine="true"')
        a('                android:textColor="@color/widget_ink"')
        a('                android:textSize="8sp"')
        a('                android:textStyle="bold" />')
        for k in range(6):
            a('            <TextView')
            a(f'                android:id="@+id/bar_{r}{c}{k}"')
            a('                android:layout_width="match_parent"')
            a('                android:layout_height="9dp"')
            a('                android:layout_marginTop="1dp"')
            a('                android:background="@drawable/widget_pill_10"')
            a('                android:ellipsize="end"')
            a('                android:gravity="center_vertical"')
            a('                android:includeFontPadding="false"')
            a('                android:paddingStart="2dp"')
            a('                android:paddingEnd="1dp"')
            a('                android:singleLine="true"')
            a('                android:textColor="@color/widget_on_pill"')
            a('                android:textSize="6.5sp"')
            a('                android:textStyle="bold"')
            a('                android:visibility="gone" />')
        a('        </LinearLayout>')
    a('    </LinearLayout>')
a('</LinearLayout>')
write_xml(os.path.join(LAYOUT_DIR, 'widget_month.xml'), '\n'.join(L))

# ---------------------------------------------------------------------------
# 4. WIDGET 2: Defter · Bugün & Yoklama (4x3) -> layout/widget_today.xml
# ---------------------------------------------------------------------------
T = []
ta = T.append
ta('<?xml version="1.0" encoding="utf-8"?>')
ta('<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"')
ta('    android:id="@+id/today_root"')
ta('    android:layout_width="match_parent"')
ta('    android:layout_height="match_parent"')
ta('    android:background="@drawable/widget_bg"')
ta('    android:orientation="vertical"')
ta('    android:padding="7dp">')
ta('')
ta('    <!-- Üst Başlık -->')
ta('    <LinearLayout')
ta('        android:layout_width="match_parent"')
ta('        android:layout_height="34dp"')
ta('        android:gravity="center_vertical"')
ta('        android:orientation="horizontal">')
ta('        <FrameLayout')
ta('            android:layout_width="3dp"')
ta('            android:layout_height="24dp"')
ta('            android:background="@color/widget_margin_red" />')
ta('        <LinearLayout')
ta('            android:layout_width="0dp"')
ta('            android:layout_height="wrap_content"')
ta('            android:layout_weight="1"')
ta('            android:orientation="vertical"')
ta('            android:paddingStart="7dp">')
ta('            <TextView')
ta('                android:id="@+id/today_title"')
ta('                android:layout_width="match_parent"')
ta('                android:layout_height="wrap_content"')
ta('                android:includeFontPadding="false"')
ta('                android:singleLine="true"')
ta('                android:text="Bugün"')
ta('                android:textColor="@color/widget_ink"')
ta('                android:textSize="13.5sp"')
ta('                android:textStyle="bold" />')
ta('            <TextView')
ta('                android:id="@+id/today_sub"')
ta('                android:layout_width="match_parent"')
ta('                android:layout_height="wrap_content"')
ta('                android:includeFontPadding="false"')
ta('                android:singleLine="true"')
ta('                android:text="Günlük program ve yoklama"')
ta('                android:textColor="@color/widget_ink_muted"')
ta('                android:textSize="9sp" />')
ta('        </LinearLayout>')
ta('        <TextView')
ta('            android:id="@+id/today_reset"')
ta('            android:layout_width="wrap_content"')
ta('            android:layout_height="24dp"')
ta('            android:layout_marginEnd="4dp"')
ta('            android:background="@drawable/widget_btn_outline"')
ta('            android:gravity="center"')
ta('            android:includeFontPadding="false"')
ta('            android:paddingStart="7dp"')
ta('            android:paddingEnd="7dp"')
ta('            android:text="Bugün"')
ta('            android:textColor="@color/widget_ink"')
ta('            android:textSize="9.5sp"')
ta('            android:textStyle="bold" />')
ta('        <TextView')
ta('            android:id="@+id/today_prev"')
ta('            android:layout_width="26dp"')
ta('            android:layout_height="24dp"')
ta('            android:layout_marginEnd="3dp"')
ta('            android:background="@drawable/widget_btn_outline"')
ta('            android:gravity="center"')
ta('            android:includeFontPadding="false"')
ta('            android:text="‹"')
ta('            android:textColor="@color/widget_ink"')
ta('            android:textSize="15sp"')
ta('            android:textStyle="bold" />')
ta('        <TextView')
ta('            android:id="@+id/today_next"')
ta('            android:layout_width="26dp"')
ta('            android:layout_height="24dp"')
ta('            android:layout_marginEnd="4dp"')
ta('            android:background="@drawable/widget_btn_outline"')
ta('            android:gravity="center"')
ta('            android:includeFontPadding="false"')
ta('            android:text="›"')
ta('            android:textColor="@color/widget_ink"')
ta('            android:textSize="15sp"')
ta('            android:textStyle="bold" />')
ta('        <TextView')
ta('            android:id="@+id/today_add"')
ta('            android:layout_width="26dp"')
ta('            android:layout_height="24dp"')
ta('            android:background="@drawable/widget_btn_ink"')
ta('            android:gravity="center"')
ta('            android:includeFontPadding="false"')
ta('            android:text="+"')
ta('            android:textColor="@color/widget_on_pill"')
ta('            android:textSize="14sp"')
ta('            android:textStyle="bold" />')
ta('    </LinearLayout>')
ta('')
ta('    <FrameLayout')
ta('        android:layout_width="match_parent"')
ta('        android:layout_height="1dp"')
ta('        android:layout_marginTop="3dp"')
ta('        android:layout_marginBottom="3dp"')
ta('        android:background="@color/widget_rule_strong" />')
ta('')
for k in range(6):
    ta('    <LinearLayout')
    ta(f'        android:id="@+id/trow_{k}"')
    ta('        android:layout_width="match_parent"')
    ta('        android:layout_height="0dp"')
    ta('        android:layout_weight="1"')
    ta('        android:layout_marginBottom="2.5dp"')
    ta('        android:background="@drawable/widget_row_card"')
    ta('        android:gravity="center_vertical"')
    ta('        android:orientation="horizontal"')
    ta('        android:paddingStart="6dp"')
    ta('        android:paddingEnd="6dp"')
    ta('        android:visibility="gone">')
    ta('        <TextView')
    ta(f'            android:id="@+id/trow_badge_{k}"')
    ta('            android:layout_width="42dp"')
    ta('            android:layout_height="20dp"')
    ta('            android:background="@drawable/widget_pill_10"')
    ta('            android:gravity="center"')
    ta('            android:includeFontPadding="false"')
    ta('            android:singleLine="true"')
    ta('            android:textColor="@color/widget_on_pill"')
    ta('            android:textSize="8sp"')
    ta('            android:textStyle="bold" />')
    ta('        <LinearLayout')
    ta('            android:layout_width="0dp"')
    ta('            android:layout_height="wrap_content"')
    ta('            android:layout_weight="1"')
    ta('            android:orientation="vertical"')
    ta('            android:paddingStart="7dp"')
    ta('            android:paddingEnd="4dp">')
    ta('            <TextView')
    ta(f'                android:id="@+id/trow_title_{k}"')
    ta('                android:layout_width="match_parent"')
    ta('                android:layout_height="wrap_content"')
    ta('                android:ellipsize="end"')
    ta('                android:includeFontPadding="false"')
    ta('                android:singleLine="true"')
    ta('                android:textColor="@color/widget_ink"')
    ta('                android:textSize="10.5sp"')
    ta('                android:textStyle="bold" />')
    ta('            <TextView')
    ta(f'                android:id="@+id/trow_sub_{k}"')
    ta('                android:layout_width="match_parent"')
    ta('                android:layout_height="wrap_content"')
    ta('                android:ellipsize="end"')
    ta('                android:includeFontPadding="false"')
    ta('                android:singleLine="true"')
    ta('                android:textColor="@color/widget_ink_muted"')
    ta('                android:textSize="8.5sp" />')
    ta('        </LinearLayout>')
    ta('        <TextView')
    ta(f'            android:id="@+id/trow_ok_{k}"')
    ta('            android:layout_width="27dp"')
    ta('            android:layout_height="22dp"')
    ta('            android:layout_marginEnd="3dp"')
    ta('            android:background="@drawable/widget_btn_outline"')
    ta('            android:gravity="center"')
    ta('            android:includeFontPadding="false"')
    ta('            android:text="✓"')
    ta('            android:textColor="@color/widget_ink"')
    ta('            android:textSize="11sp"')
    ta('            android:textStyle="bold"')
    ta('            android:visibility="gone" />')
    ta('        <TextView')
    ta(f'            android:id="@+id/trow_no_{k}"')
    ta('            android:layout_width="27dp"')
    ta('            android:layout_height="22dp"')
    ta('            android:background="@drawable/widget_btn_outline"')
    ta('            android:gravity="center"')
    ta('            android:includeFontPadding="false"')
    ta('            android:text="✕"')
    ta('            android:textColor="@color/widget_ink"')
    ta('            android:textSize="11sp"')
    ta('            android:textStyle="bold"')
    ta('            android:visibility="gone" />')
    ta('    </LinearLayout>')
ta('    <TextView')
ta('        android:id="@+id/today_empty"')
ta('        android:layout_width="match_parent"')
ta('        android:layout_height="0dp"')
ta('        android:layout_weight="1"')
ta('        android:gravity="center"')
ta('        android:text="Bu gün için kayıtlı ders, sınav veya görev yok.\\nYeni eklemek için + butonuna dokun."')
ta('        android:textColor="@color/widget_ink_muted"')
ta('        android:textSize="11sp" />')
ta('</LinearLayout>')
write_xml(os.path.join(LAYOUT_DIR, 'widget_today.xml'), '\n'.join(T))

# ---------------------------------------------------------------------------
# 5. WIDGET 3: Defter · Haftalık Program (5x3) -> layout/widget_week.xml
# ---------------------------------------------------------------------------
W = []
wa = W.append
wa('<?xml version="1.0" encoding="utf-8"?>')
wa('<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"')
wa('    android:id="@+id/week_root"')
wa('    android:layout_width="match_parent"')
wa('    android:layout_height="match_parent"')
wa('    android:background="@drawable/widget_bg"')
wa('    android:orientation="vertical"')
wa('    android:padding="6dp">')
wa('')
wa('    <!-- Üst Çubuk -->')
wa('    <LinearLayout')
wa('        android:layout_width="match_parent"')
wa('        android:layout_height="28dp"')
wa('        android:gravity="center_vertical"')
wa('        android:orientation="horizontal"')
wa('        android:paddingBottom="2dp">')
wa('        <FrameLayout')
wa('            android:layout_width="3dp"')
wa('            android:layout_height="18dp"')
wa('            android:background="@color/widget_margin_red" />')
wa('        <TextView')
wa('            android:id="@+id/week_title"')
wa('            android:layout_width="0dp"')
wa('            android:layout_height="match_parent"')
wa('            android:layout_weight="1"')
wa('            android:gravity="center_vertical"')
wa('            android:includeFontPadding="false"')
wa('            android:paddingStart="6dp"')
wa('            android:singleLine="true"')
wa('            android:text="Bu Hafta"')
wa('            android:textColor="@color/widget_ink"')
wa('            android:textSize="13sp"')
wa('            android:textStyle="bold" />')
wa('        <TextView')
wa('            android:id="@+id/week_reset"')
wa('            android:layout_width="wrap_content"')
wa('            android:layout_height="22dp"')
wa('            android:layout_marginEnd="4dp"')
wa('            android:background="@drawable/widget_btn_outline"')
wa('            android:gravity="center"')
wa('            android:includeFontPadding="false"')
wa('            android:paddingStart="6dp"')
wa('            android:paddingEnd="6dp"')
wa('            android:text="Bu Hafta"')
wa('            android:textColor="@color/widget_ink"')
wa('            android:textSize="9sp"')
wa('            android:textStyle="bold" />')
wa('        <TextView')
wa('            android:id="@+id/week_prev"')
wa('            android:layout_width="25dp"')
wa('            android:layout_height="22dp"')
wa('            android:layout_marginEnd="3dp"')
wa('            android:background="@drawable/widget_btn_outline"')
wa('            android:gravity="center"')
wa('            android:includeFontPadding="false"')
wa('            android:text="‹"')
wa('            android:textColor="@color/widget_ink"')
wa('            android:textSize="15sp"')
wa('            android:textStyle="bold" />')
wa('        <TextView')
wa('            android:id="@+id/week_next"')
wa('            android:layout_width="25dp"')
wa('            android:layout_height="22dp"')
wa('            android:layout_marginEnd="4dp"')
wa('            android:background="@drawable/widget_btn_outline"')
wa('            android:gravity="center"')
wa('            android:includeFontPadding="false"')
wa('            android:text="›"')
wa('            android:textColor="@color/widget_ink"')
wa('            android:textSize="15sp"')
wa('            android:textStyle="bold" />')
wa('        <TextView')
wa('            android:id="@+id/week_add"')
wa('            android:layout_width="25dp"')
wa('            android:layout_height="22dp"')
wa('            android:background="@drawable/widget_btn_ink"')
wa('            android:gravity="center"')
wa('            android:includeFontPadding="false"')
wa('            android:text="+"')
wa('            android:textColor="@color/widget_on_pill"')
wa('            android:textSize="14sp"')
wa('            android:textStyle="bold" />')
wa('    </LinearLayout>')
wa('')
wa('    <!-- 7 Gün Sütunu (Her sütunda 5 kart yuvası) -->')
wa('    <LinearLayout')
wa('        android:layout_width="match_parent"')
wa('        android:layout_height="0dp"')
wa('        android:layout_weight="1"')
wa('        android:orientation="horizontal">')
for c, wname in enumerate(('Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cts', 'Paz')):
    wa('        <LinearLayout')
    wa(f'            android:id="@+id/wcol_{c}"')
    wa('            android:layout_width="0dp"')
    wa('            android:layout_height="match_parent"')
    wa('            android:layout_weight="1"')
    wa('            android:background="@drawable/widget_cell_normal"')
    wa('            android:orientation="vertical"')
    wa('            android:padding="1.5dp">')
    wa('            <LinearLayout')
    wa('                android:layout_width="match_parent"')
    wa('                android:layout_height="16dp"')
    wa('                android:gravity="center"')
    wa('                android:orientation="horizontal">')
    wa('                <TextView')
    wa(f'                    android:id="@+id/wday_name_{c}"')
    wa('                    android:layout_width="wrap_content"')
    wa('                    android:layout_height="wrap_content"')
    wa('                    android:layout_marginEnd="2dp"')
    wa('                    android:includeFontPadding="false"')
    wa(f'                    android:text="{wname}"')
    wa('                    android:textColor="@color/widget_ink_muted"')
    wa('                    android:textSize="7.5sp"')
    wa('                    android:textStyle="bold" />')
    wa('                <TextView')
    wa(f'                    android:id="@+id/wday_num_{c}"')
    wa('                    android:layout_width="14dp"')
    wa('                    android:layout_height="14dp"')
    wa('                    android:gravity="center"')
    wa('                    android:includeFontPadding="false"')
    wa('                    android:singleLine="true"')
    wa('                    android:textColor="@color/widget_ink"')
    wa('                    android:textSize="7.5sp"')
    wa('                    android:textStyle="bold" />')
    wa('            </LinearLayout>')
    for k in range(5):
        wa('            <LinearLayout')
        wa(f'                android:id="@+id/wcard_{c}{k}"')
        wa('                android:layout_width="match_parent"')
        wa('                android:layout_height="0dp"')
        wa('                android:layout_weight="1"')
        wa('                android:layout_marginTop="1.5dp"')
        wa('                android:background="@drawable/widget_pill_10"')
        wa('                android:gravity="center_vertical"')
        wa('                android:orientation="vertical"')
        wa('                android:paddingStart="2.5dp"')
        wa('                android:paddingEnd="2dp"')
        wa('                android:visibility="gone">')
        wa('                <TextView')
        wa(f'                    android:id="@+id/wtime_{c}{k}"')
        wa('                    android:layout_width="match_parent"')
        wa('                    android:layout_height="wrap_content"')
        wa('                    android:includeFontPadding="false"')
        wa('                    android:singleLine="true"')
        wa('                    android:textColor="#E8E6DF"')
        wa('                    android:textSize="6.5sp"')
        wa('                    android:textStyle="bold" />')
        wa('                <TextView')
        wa(f'                    android:id="@+id/wtitle_{c}{k}"')
        wa('                    android:layout_width="match_parent"')
        wa('                    android:layout_height="wrap_content"')
        wa('                    android:ellipsize="end"')
        wa('                    android:includeFontPadding="false"')
        wa('                    android:singleLine="true"')
        wa('                    android:textColor="@color/widget_on_pill"')
        wa('                    android:textSize="7.5sp"')
        wa('                    android:textStyle="bold" />')
        wa('            </LinearLayout>')
    wa('        </LinearLayout>')
wa('    </LinearLayout>')
wa('</LinearLayout>')
write_xml(os.path.join(LAYOUT_DIR, 'widget_week.xml'), '\n'.join(W))

# ---------------------------------------------------------------------------
# 6. WIDGET 4: Defter · Sınav & Devamsızlık (4x2) -> layout/widget_exams_attendance.xml
# ---------------------------------------------------------------------------
E = []
ea = E.append
ea('<?xml version="1.0" encoding="utf-8"?>')
ea('<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"')
ea('    android:id="@+id/ea_root"')
ea('    android:layout_width="match_parent"')
ea('    android:layout_height="match_parent"')
ea('    android:background="@drawable/widget_bg"')
ea('    android:orientation="vertical"')
ea('    android:padding="7dp">')
ea('')
ea('    <!-- Sekme Çubuğu -->')
ea('    <LinearLayout')
ea('        android:layout_width="match_parent"')
ea('        android:layout_height="28dp"')
ea('        android:gravity="center_vertical"')
ea('        android:orientation="horizontal">')
ea('        <FrameLayout')
ea('            android:layout_width="3dp"')
ea('            android:layout_height="18dp"')
ea('            android:layout_marginEnd="6dp"')
ea('            android:background="@color/widget_margin_red" />')
ea('        <TextView')
ea('            android:id="@+id/ea_tab_exams"')
ea('            android:layout_width="wrap_content"')
ea('            android:layout_height="23dp"')
ea('            android:layout_marginEnd="5dp"')
ea('            android:background="@drawable/widget_btn_ink"')
ea('            android:gravity="center"')
ea('            android:includeFontPadding="false"')
ea('            android:paddingStart="9dp"')
ea('            android:paddingEnd="9dp"')
ea('            android:text="Sınav Sayacı"')
ea('            android:textColor="@color/widget_on_pill"')
ea('            android:textSize="9.5sp"')
ea('            android:textStyle="bold" />')
ea('        <TextView')
ea('            android:id="@+id/ea_tab_att"')
ea('            android:layout_width="wrap_content"')
ea('            android:layout_height="23dp"')
ea('            android:background="@drawable/widget_btn_outline"')
ea('            android:gravity="center"')
ea('            android:includeFontPadding="false"')
ea('            android:paddingStart="9dp"')
ea('            android:paddingEnd="9dp"')
ea('            android:text="Devamsızlık"')
ea('            android:textColor="@color/widget_ink"')
ea('            android:textSize="9.5sp"')
ea('            android:textStyle="bold" />')
ea('        <FrameLayout')
ea('            android:layout_width="0dp"')
ea('            android:layout_height="1dp"')
ea('            android:layout_weight="1" />')
ea('        <TextView')
ea('            android:id="@+id/ea_open_btn"')
ea('            android:layout_width="wrap_content"')
ea('            android:layout_height="23dp"')
ea('            android:background="@drawable/widget_btn_outline"')
ea('            android:gravity="center"')
ea('            android:includeFontPadding="false"')
ea('            android:paddingStart="8dp"')
ea('            android:paddingEnd="8dp"')
ea('            android:text="Aç ›"')
ea('            android:textColor="@color/widget_ink"')
ea('            android:textSize="9.5sp"')
ea('            android:textStyle="bold" />')
ea('    </LinearLayout>')
ea('')
ea('    <FrameLayout')
ea('        android:layout_width="match_parent"')
ea('        android:layout_height="1dp"')
ea('        android:layout_marginTop="3dp"')
ea('        android:layout_marginBottom="3dp"')
ea('        android:background="@color/widget_rule_strong" />')
ea('')
for k in range(4):
    ea('    <LinearLayout')
    ea(f'        android:id="@+id/earow_{k}"')
    ea('        android:layout_width="match_parent"')
    ea('        android:layout_height="0dp"')
    ea('        android:layout_weight="1"')
    ea('        android:layout_marginBottom="2.5dp"')
    ea('        android:background="@drawable/widget_row_card"')
    ea('        android:gravity="center_vertical"')
    ea('        android:orientation="horizontal"')
    ea('        android:paddingStart="6dp"')
    ea('        android:paddingEnd="6dp"')
    ea('        android:visibility="gone">')
    ea('        <TextView')
    ea(f'            android:id="@+id/earow_dot_{k}"')
    ea('            android:layout_width="5dp"')
    ea('            android:layout_height="20dp"')
    ea('            android:background="@drawable/widget_pill_10" />')
    ea('        <LinearLayout')
    ea('            android:layout_width="0dp"')
    ea('            android:layout_height="wrap_content"')
    ea('            android:layout_weight="1"')
    ea('            android:orientation="vertical"')
    ea('            android:paddingStart="7dp"')
    ea('            android:paddingEnd="5dp">')
    ea('            <TextView')
    ea(f'                android:id="@+id/earow_title_{k}"')
    ea('                android:layout_width="match_parent"')
    ea('                android:layout_height="wrap_content"')
    ea('                android:ellipsize="end"')
    ea('                android:includeFontPadding="false"')
    ea('                android:singleLine="true"')
    ea('                android:textColor="@color/widget_ink"')
    ea('                android:textSize="10.5sp"')
    ea('                android:textStyle="bold" />')
    ea('            <TextView')
    ea(f'                android:id="@+id/earow_sub_{k}"')
    ea('                android:layout_width="match_parent"')
    ea('                android:layout_height="wrap_content"')
    ea('                android:ellipsize="end"')
    ea('                android:includeFontPadding="false"')
    ea('                android:singleLine="true"')
    ea('                android:textColor="@color/widget_ink_muted"')
    ea('                android:textSize="8.5sp" />')
    ea('        </LinearLayout>')
    ea('        <TextView')
    ea(f'            android:id="@+id/earow_badge_{k}"')
    ea('            android:layout_width="wrap_content"')
    ea('            android:layout_height="19dp"')
    ea('            android:background="@drawable/widget_status_ok"')
    ea('            android:gravity="center"')
    ea('            android:includeFontPadding="false"')
    ea('            android:paddingStart="6dp"')
    ea('            android:paddingEnd="6dp"')
    ea('            android:singleLine="true"')
    ea('            android:textColor="@color/widget_ink"')
    ea('            android:textSize="8.5sp"')
    ea('            android:textStyle="bold" />')
    ea('    </LinearLayout>')
ea('    <TextView')
ea('        android:id="@+id/ea_empty"')
ea('        android:layout_width="match_parent"')
ea('        android:layout_height="0dp"')
ea('        android:layout_weight="1"')
ea('        android:gravity="center"')
ea('        android:text="Henüz kayıtlı sınav veya ders bulunmuyor."')
ea('        android:textColor="@color/widget_ink_muted"')
ea('        android:textSize="10sp" />')
ea('</LinearLayout>')
write_xml(os.path.join(LAYOUT_DIR, 'widget_exams_attendance.xml'), '\n'.join(E))

# ---------------------------------------------------------------------------
# 7. AppWidget Provider Info XML Dosyaları (4 Farklı Widget Seçeneği)
# ---------------------------------------------------------------------------
write_xml(
    os.path.join(XML_DIR, 'month_widget_info.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/widget_month_desc"
    android:initialLayout="@layout/widget_month"
    android:minWidth="270dp"
    android:minHeight="250dp"
    android:minResizeWidth="220dp"
    android:minResizeHeight="200dp"
    android:previewLayout="@layout/widget_month"
    android:resizeMode="horizontal|vertical"
    android:targetCellWidth="5"
    android:targetCellHeight="4"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />""",
)

write_xml(
    os.path.join(XML_DIR, 'today_widget_info.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/widget_today_desc"
    android:initialLayout="@layout/widget_today"
    android:minWidth="250dp"
    android:minHeight="180dp"
    android:minResizeWidth="180dp"
    android:minResizeHeight="120dp"
    android:previewLayout="@layout/widget_today"
    android:resizeMode="horizontal|vertical"
    android:targetCellWidth="4"
    android:targetCellHeight="3"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />""",
)

write_xml(
    os.path.join(XML_DIR, 'week_widget_info.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/widget_week_desc"
    android:initialLayout="@layout/widget_week"
    android:minWidth="270dp"
    android:minHeight="180dp"
    android:minResizeWidth="220dp"
    android:minResizeHeight="140dp"
    android:previewLayout="@layout/widget_week"
    android:resizeMode="horizontal|vertical"
    android:targetCellWidth="5"
    android:targetCellHeight="3"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />""",
)

write_xml(
    os.path.join(XML_DIR, 'exams_attendance_widget_info.xml'),
    """<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/widget_ea_desc"
    android:initialLayout="@layout/widget_exams_attendance"
    android:minWidth="250dp"
    android:minHeight="130dp"
    android:minResizeWidth="180dp"
    android:minResizeHeight="110dp"
    android:previewLayout="@layout/widget_exams_attendance"
    android:resizeMode="horizontal|vertical"
    android:targetCellWidth="4"
    android:targetCellHeight="2"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />""",
)

# ---------------------------------------------------------------------------
# 8. Strings (4 Widget İsim ve Açıklamaları)
# ---------------------------------------------------------------------------
write_xml(
    os.path.join(VALUES_DIR, 'strings.xml'),
    """<?xml version='1.0' encoding='utf-8'?>
<resources>
    <string name="app_name">Defter</string>
    <string name="title_activity_main">Defter</string>
    <string name="package_name">com.defter.planner</string>
    <string name="custom_url_scheme">com.defter.planner</string>

    <string name="widget_label">Defter · Aylık Ajanda (5×4)</string>
    <string name="widget_description">Tüm ders, sınav ve görevleri tek bakışta gösteren etkileşimli aylık ajanda</string>

    <string name="widget_month_label">Defter · Aylık Ajanda (5×4)</string>
    <string name="widget_month_desc">Tüm ders, sınav ve görevleri tek bakışta gösteren etkileşimli aylık ajanda</string>

    <string name="widget_today_label">Defter · Bugün &amp; Hızlı Yoklama (4×3)</string>
    <string name="widget_today_desc">Günlük program, ana ekrandan tek dokunuşla yoklama (✓/✕) ve görev tamamlama</string>

    <string name="widget_week_label">Defter · Haftalık Program (5×3)</string>
    <string name="widget_week_desc">Pazartesi–Pazar 7 sütunlu haftalık ders, derslik ve sınav tablosu</string>

    <string name="widget_ea_label">Defter · Sınav &amp; Devamsızlık (4×2)</string>
    <string name="widget_ea_desc">Yaklaşan sınav geri sayımı ve ders bazlı devamsızlık takip kartı</string>
</resources>""",
)

print('All Defter widget layouts and drawables regenerated without <View> tags.')
