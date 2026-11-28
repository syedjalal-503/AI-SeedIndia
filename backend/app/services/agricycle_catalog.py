"""Curated reference data for AgriCycle — intercropping and residue reuse.

Everything here is a *rule-based* agronomic reference, not a field trial
result. Crop water use, season windows, residue shares and conversion ratios
are typical values taken from general extension guidance; the API labels every
derived number as an estimate so a farmer or FPO can verify it locally.

Sources used for the ranges (general guidance, not district-specific):
  * ICAR Handbook of Agriculture — cropping systems and residue management.
  * FAO Crop Diversification / Conservation Agriculture guidance.
  * ICAR-IIHR and state agricultural university compost and vermicompost
    extension bulletins (conversion ratios, C:N guidance).
"""

SEASONS = ["Kharif", "Rabi", "Zaid"]
WATER_LEVELS = ["Low", "Medium", "High"]

SOIL_TYPES = [
    "Alluvial Soil",
    "Black Soil",
    "Brown Forest Soil",
    "Clay Soil",
    "Laterite Soil",
    "Loamy Soil",
    "Red Soil",
    "Sandy Saline Soil",
    "Sandy Soil",
]

# ---------------------------------------------------------------------------
# Crops
# ---------------------------------------------------------------------------
# water: seasonal water demand class (Low / Medium / High)
# traits: general stress tolerance of the crop (not of a named variety)
# residues: typical composition of the crop's field residue mass

CROPS = {
    "Rice": {
        "family": "cereal",
        "seasons": ["Kharif", "Rabi"],
        "water": "High",
        "duration_days": (110, 150),
        "canopy": "medium",
        "root": "shallow",
        "fixes_nitrogen": False,
        "traits": {"drought": "low", "flood": "high", "salinity": "moderate", "heat": "moderate"},
        "soils": ["Alluvial Soil", "Clay Soil", "Loamy Soil"],
        "residues": [
            {"type": "Straw", "share_pct": 72, "best_uses": ["mulch", "compost", "biochar", "livestock_feed", "mushroom"],
             "note": "High silica and C:N around 60-80; needs nitrogen or dung to compost well."},
            {"type": "Husk", "share_pct": 20, "best_uses": ["compost", "biochar", "mulch"],
             "note": "Bulky and slow to break down; useful as biochar feedstock or mulch."},
            {"type": "Bran", "share_pct": 8, "best_uses": ["livestock_feed", "compost"],
             "note": "Milling by-product; feed use only through a verified feed ration."},
        ],
    },
    "Wheat": {
        "family": "cereal",
        "seasons": ["Rabi"],
        "water": "Medium",
        "duration_days": (100, 145),
        "canopy": "medium",
        "root": "medium",
        "fixes_nitrogen": False,
        "traits": {"drought": "moderate", "flood": "low", "salinity": "moderate", "heat": "moderate"},
        "soils": ["Alluvial Soil", "Loamy Soil", "Black Soil"],
        "residues": [
            {"type": "Straw", "share_pct": 80, "best_uses": ["mulch", "compost", "biochar", "livestock_feed", "mushroom"],
             "note": "Widely used for mulch and mushroom substrate; baled straw has competing fodder demand."},
            {"type": "Chaff", "share_pct": 20, "best_uses": ["compost", "mulch", "livestock_feed"],
             "note": "Light and dusty; keep out of drains and water courses."},
        ],
    },
    "Maize": {
        "family": "cereal",
        "seasons": ["Kharif", "Rabi", "Zaid"],
        "water": "Medium",
        "duration_days": (85, 120),
        "canopy": "tall",
        "root": "medium",
        "fixes_nitrogen": False,
        "traits": {"drought": "moderate", "flood": "low", "salinity": "low", "heat": "moderate"},
        "soils": ["Loamy Soil", "Red Soil", "Alluvial Soil", "Black Soil"],
        "residues": [
            {"type": "Stalks", "share_pct": 50, "best_uses": ["compost", "biochar", "livestock_feed", "mulch"],
             "note": "Chop before composting or feeding; whole stalks are slow to decompose."},
            {"type": "Leaves", "share_pct": 25, "best_uses": ["compost", "mulch", "livestock_feed"],
             "note": "Faster to break down than stalks; good for compost layering."},
            {"type": "Cobs", "share_pct": 25, "best_uses": ["biochar", "compost", "mulch"],
             "note": "Cobs are the best smallholder biochar feedstock in this catalogue."},
        ],
    },
    "Sorghum": {
        "family": "cereal",
        "seasons": ["Kharif", "Rabi"],
        "water": "Low",
        "duration_days": (95, 130),
        "canopy": "tall",
        "root": "deep",
        "fixes_nitrogen": False,
        "traits": {"drought": "high", "flood": "low", "salinity": "moderate", "heat": "high"},
        "soils": ["Black Soil", "Red Soil", "Loamy Soil"],
        "residues": [
            {"type": "Stalks", "share_pct": 75, "best_uses": ["livestock_feed", "compost", "mulch", "biochar"],
             "note": "Important dry-season fodder in the Deccan; balance fodder and soil cover."},
            {"type": "Panicle chaff", "share_pct": 25, "best_uses": ["compost", "mulch", "livestock_feed"],
             "note": "Fine material; compost with a nitrogen source."},
        ],
    },
    "Pearl millet": {
        "family": "cereal",
        "seasons": ["Kharif", "Zaid"],
        "water": "Low",
        "duration_days": (75, 95),
        "canopy": "tall",
        "root": "deep",
        "fixes_nitrogen": False,
        "traits": {"drought": "high", "flood": "low", "salinity": "moderate", "heat": "high"},
        "soils": ["Sandy Soil", "Sandy Saline Soil", "Red Soil", "Loamy Soil"],
        "residues": [
            {"type": "Stalks", "share_pct": 70, "best_uses": ["livestock_feed", "mulch", "compost"],
             "note": "Valued as fodder in arid districts; mulching competes with feed demand."},
            {"type": "Cobs", "share_pct": 30, "best_uses": ["mulch", "compost", "biochar"],
             "note": "Low bulk density; combine with other residues for biochar."},
        ],
    },
    "Finger millet": {
        "family": "cereal",
        "seasons": ["Kharif"],
        "water": "Low",
        "duration_days": (95, 120),
        "canopy": "short",
        "root": "shallow",
        "fixes_nitrogen": False,
        "traits": {"drought": "moderate", "flood": "low", "salinity": "low", "heat": "moderate"},
        "soils": ["Red Soil", "Laterite Soil", "Loamy Soil"],
        "residues": [
            {"type": "Straw", "share_pct": 85, "best_uses": ["livestock_feed", "mulch", "compost"],
             "note": "Palatable fodder; return part of it as mulch to protect red soils."},
            {"type": "Chaff", "share_pct": 15, "best_uses": ["compost", "mulch", "livestock_feed"],
             "note": "Mix into compost or feed as part of a ration."},
        ],
    },
    "Sugarcane": {
        "family": "sugar",
        "seasons": ["Kharif", "Zaid"],
        "water": "High",
        "duration_days": (300, 365),
        "canopy": "tall",
        "root": "deep",
        "fixes_nitrogen": False,
        "traits": {"drought": "low", "flood": "moderate", "salinity": "moderate", "heat": "moderate"},
        "soils": ["Alluvial Soil", "Black Soil", "Loamy Soil"],
        "residues": [
            {"type": "Trash", "share_pct": 55, "best_uses": ["mulch", "compost", "biochar"],
             "note": "Trash blanketing conserves moisture and suppresses weeds; watch for fire risk."},
            {"type": "Bagasse", "share_pct": 30, "best_uses": ["compost", "biochar", "mushroom"],
             "note": "Mill by-product; usually burned for power, so only surplus is available."},
            {"type": "Press mud", "share_pct": 15, "best_uses": ["compost", "vermicompost"],
             "note": "Nutrient-rich filter cake; compost before field application."},
        ],
    },
    "Cotton": {
        "family": "fibre",
        "seasons": ["Kharif"],
        "water": "Medium",
        "duration_days": (150, 210),
        "canopy": "medium",
        "root": "deep",
        "fixes_nitrogen": False,
        "traits": {"drought": "moderate", "flood": "low", "salinity": "moderate", "heat": "high"},
        "soils": ["Black Soil", "Red Soil", "Loamy Soil"],
        "residues": [
            {"type": "Sticks", "share_pct": 60, "best_uses": ["biochar", "compost", "mulch"],
             "note": "Woody; shred before composting or use as biochar feedstock."},
            {"type": "Gin trash", "share_pct": 40, "best_uses": ["compost", "vermicompost"],
             "note": "May carry pesticide residue; compost thoroughly and avoid feeding."},
        ],
    },
    "Groundnut": {
        "family": "legume",
        "seasons": ["Kharif", "Rabi", "Zaid"],
        "water": "Medium",
        "duration_days": (100, 140),
        "canopy": "short",
        "root": "deep",
        "fixes_nitrogen": True,
        "traits": {"drought": "moderate", "flood": "low", "salinity": "low", "heat": "moderate"},
        "soils": ["Red Soil", "Sandy Soil", "Loamy Soil", "Black Soil"],
        "residues": [
            {"type": "Shells", "share_pct": 45, "best_uses": ["compost", "biochar", "mulch"],
             "note": "Bulky and slow to decompose; good biochar feedstock."},
            {"type": "Haulms", "share_pct": 55, "best_uses": ["livestock_feed", "compost", "mulch"],
             "note": "High-quality fodder. Do not feed mouldy haulms — aflatoxin risk."},
        ],
    },
    "Soybean": {
        "family": "legume",
        "seasons": ["Kharif"],
        "water": "Medium",
        "duration_days": (90, 120),
        "canopy": "short",
        "root": "medium",
        "fixes_nitrogen": True,
        "traits": {"drought": "low", "flood": "low", "salinity": "low", "heat": "low"},
        "soils": ["Black Soil", "Loamy Soil", "Red Soil"],
        "residues": [
            {"type": "Stalks", "share_pct": 60, "best_uses": ["compost", "mulch", "livestock_feed"],
             "note": "Nitrogen-rich; excellent compost partner for cereal straw."},
            {"type": "Pods", "share_pct": 40, "best_uses": ["compost", "mulch", "livestock_feed"],
             "note": "Mix into compost; low bulk density."},
        ],
    },
    "Chickpea": {
        "family": "legume",
        "seasons": ["Rabi"],
        "water": "Low",
        "duration_days": (95, 120),
        "canopy": "short",
        "root": "deep",
        "fixes_nitrogen": True,
        "traits": {"drought": "high", "flood": "low", "salinity": "moderate", "heat": "moderate"},
        "soils": ["Black Soil", "Loamy Soil", "Red Soil"],
        "residues": [
            {"type": "Stalks", "share_pct": 60, "best_uses": ["livestock_feed", "compost", "mulch"],
             "note": "Good dry fodder in rabi districts."},
            {"type": "Husks", "share_pct": 40, "best_uses": ["compost", "mulch", "livestock_feed"],
             "note": "Low bulk density; compost with cereal residue."},
        ],
    },
    "Pigeon pea": {
        "family": "legume",
        "seasons": ["Kharif"],
        "water": "Low",
        "duration_days": (120, 180),
        "canopy": "tall",
        "root": "deep",
        "fixes_nitrogen": True,
        "traits": {"drought": "high", "flood": "low", "salinity": "moderate", "heat": "high"},
        "soils": ["Black Soil", "Red Soil", "Loamy Soil"],
        "residues": [
            {"type": "Stalks", "share_pct": 70, "best_uses": ["compost", "biochar", "mulch"],
             "note": "Woody; shred before composting."},
            {"type": "Husks", "share_pct": 30, "best_uses": ["livestock_feed", "compost", "mulch"],
             "note": "Useful dry fodder."},
        ],
    },
    "Black gram": {
        "family": "legume",
        "seasons": ["Kharif", "Rabi", "Zaid"],
        "water": "Low",
        "duration_days": (60, 90),
        "canopy": "short",
        "root": "shallow",
        "fixes_nitrogen": True,
        "traits": {"drought": "moderate", "flood": "low", "salinity": "low", "heat": "moderate"},
        "soils": ["Black Soil", "Loamy Soil", "Alluvial Soil", "Red Soil"],
        "residues": [
            {"type": "Stalks", "share_pct": 60, "best_uses": ["livestock_feed", "compost", "mulch"],
             "note": "Short-duration haulms are a useful compost nitrogen source."},
            {"type": "Husks", "share_pct": 40, "best_uses": ["livestock_feed", "compost"],
             "note": "Feed as part of a balanced ration."},
        ],
    },
    "Green gram": {
        "family": "legume",
        "seasons": ["Kharif", "Zaid"],
        "water": "Low",
        "duration_days": (60, 85),
        "canopy": "short",
        "root": "shallow",
        "fixes_nitrogen": True,
        "traits": {"drought": "moderate", "flood": "low", "salinity": "low", "heat": "moderate"},
        "soils": ["Black Soil", "Loamy Soil", "Red Soil", "Alluvial Soil"],
        "residues": [
            {"type": "Stalks", "share_pct": 60, "best_uses": ["livestock_feed", "compost", "mulch"],
             "note": "Nitrogen-rich haulms; compost with cereal straw to balance C:N."},
            {"type": "Husks", "share_pct": 40, "best_uses": ["livestock_feed", "compost"],
             "note": "Low bulk density."},
        ],
    },
    "Cowpea": {
        "family": "legume",
        "seasons": ["Kharif", "Zaid"],
        "water": "Low",
        "duration_days": (60, 90),
        "canopy": "short",
        "root": "medium",
        "fixes_nitrogen": True,
        "traits": {"drought": "high", "flood": "low", "salinity": "low", "heat": "high"},
        "soils": ["Sandy Soil", "Red Soil", "Loamy Soil", "Black Soil"],
        "residues": [
            {"type": "Stalks", "share_pct": 60, "best_uses": ["livestock_feed", "compost", "mulch"],
             "note": "Palatable haulms; high-quality fodder where water is scarce."},
            {"type": "Husks", "share_pct": 40, "best_uses": ["livestock_feed", "compost"],
             "note": "Mix into a ration or compost."},
        ],
    },
    "Lentil": {
        "family": "legume",
        "seasons": ["Rabi"],
        "water": "Low",
        "duration_days": (95, 120),
        "canopy": "short",
        "root": "shallow",
        "fixes_nitrogen": True,
        "traits": {"drought": "moderate", "flood": "low", "salinity": "low", "heat": "low"},
        "soils": ["Loamy Soil", "Black Soil", "Alluvial Soil"],
        "residues": [
            {"type": "Stalks", "share_pct": 60, "best_uses": ["livestock_feed", "compost", "mulch"],
             "note": "Useful rabi fodder where livestock pressure is high."},
            {"type": "Husks", "share_pct": 40, "best_uses": ["compost", "livestock_feed"],
             "note": "Low bulk density."},
        ],
    },
    "Mustard": {
        "family": "oilseed",
        "seasons": ["Rabi"],
        "water": "Low",
        "duration_days": (90, 130),
        "canopy": "medium",
        "root": "deep",
        "fixes_nitrogen": False,
        "traits": {"drought": "high", "flood": "low", "salinity": "moderate", "heat": "moderate"},
        "soils": ["Loamy Soil", "Sandy Soil", "Alluvial Soil", "Black Soil"],
        "residues": [
            {"type": "Stover", "share_pct": 85, "best_uses": ["compost", "mulch", "biochar"],
             "note": "Lignin-rich; compost with dung or a legume residue."},
            {"type": "Chaff", "share_pct": 15, "best_uses": ["compost", "mulch", "livestock_feed"],
             "note": "Fine material; keep out of water courses."},
        ],
    },
    "Sesame": {
        "family": "oilseed",
        "seasons": ["Kharif", "Zaid"],
        "water": "Low",
        "duration_days": (80, 100),
        "canopy": "short",
        "root": "shallow",
        "fixes_nitrogen": False,
        "traits": {"drought": "moderate", "flood": "low", "salinity": "low", "heat": "high"},
        "soils": ["Sandy Soil", "Red Soil", "Loamy Soil"],
        "residues": [
            {"type": "Stalks", "share_pct": 70, "best_uses": ["compost", "mulch", "biochar"],
             "note": "Thin stalks; useful mulch where wind erosion is a concern."},
            {"type": "Husks", "share_pct": 30, "best_uses": ["compost", "mulch"],
             "note": "Mix into compost."},
        ],
    },
}

# ---------------------------------------------------------------------------
# Documented intercrop patterns
# ---------------------------------------------------------------------------
# row_ratio is a general extension recommendation, not a local trial result.
# Every pattern is optional: crops not listed here are still scored, but with
# no spacing guidance and an explicit data gap.

PAIR_PATTERNS = {
    ("Maize", "Cowpea"): {
        "row_ratio": "Main crop 2 rows : intercrop 1 row",
        "mechanism": "Cowpea fixes nitrogen and covers the ground early, while maize stays erect and uses the upper canopy. Cowpea finishes before maize canopy closure.",
    },
    ("Maize", "Black gram"): {
        "row_ratio": "Main crop 2 rows : intercrop 1 row",
        "mechanism": "Short-duration black gram uses early-season moisture and fixes nitrogen before maize shades it out.",
    },
    ("Maize", "Green gram"): {
        "row_ratio": "Main crop 2 rows : intercrop 1 row",
        "mechanism": "Green gram is a short-duration legume that fits the early maize window and returns nitrogen in its haulms.",
    },
    ("Maize", "Pigeon pea"): {
        "row_ratio": "Main crop 2 rows : intercrop 1 row",
        "mechanism": "Pigeon pea roots deeper than maize and continues after maize harvest, adding a later pulse harvest and nitrogen.",
    },
    ("Maize", "Soybean"): {
        "row_ratio": "Main crop 2 rows : intercrop 2 rows",
        "mechanism": "Soybean and maize share the kharif window; soybean covers soil early and fixes nitrogen, maize provides the cash crop.",
    },
    ("Maize", "Groundnut"): {
        "row_ratio": "Main crop 2 rows : intercrop 2 rows",
        "mechanism": "Groundnut is a low-canopy legume that uses early moisture and fixes nitrogen; both crops need moderate water.",
    },
    ("Sorghum", "Pigeon pea"): {
        "row_ratio": "Main crop 2 rows : intercrop 1 row",
        "mechanism": "Classic Deccan dryland pairing: both are drought-tolerant, pigeon pea roots deeper and fixes nitrogen, and the pulse harvest follows sorghum.",
    },
    ("Sorghum", "Cowpea"): {
        "row_ratio": "Main crop 2 rows : intercrop 1 row",
        "mechanism": "Cowpea covers the inter-row space early, fixes nitrogen and provides fodder haulms after a short season.",
    },
    ("Pearl millet", "Cowpea"): {
        "row_ratio": "Main crop 2 rows : intercrop 1 row",
        "mechanism": "Both tolerate low rainfall; cowpea fixes nitrogen and its haulms are valuable fodder in arid districts.",
    },
    ("Pearl millet", "Green gram"): {
        "row_ratio": "Main crop 2 rows : intercrop 1 row",
        "mechanism": "Green gram is a short-duration legume suited to the same low-rainfall window as pearl millet.",
    },
    ("Cotton", "Green gram"): {
        "row_ratio": "Main crop 1 row : intercrop 1 row (early season)",
        "mechanism": "Green gram uses early cotton row space, fixes nitrogen and is harvested before cotton canopy closure.",
    },
    ("Cotton", "Black gram"): {
        "row_ratio": "Main crop 1 row : intercrop 1 row (early season)",
        "mechanism": "Black gram is a short-duration legume that fits the early cotton season and adds nitrogen to the rotation.",
    },
    ("Cotton", "Groundnut"): {
        "row_ratio": "Main crop 1 row : intercrop 1 row",
        "mechanism": "Groundnut is a low-canopy legume that fixes nitrogen and uses early moisture without competing for light.",
    },
    ("Sugarcane", "Black gram"): {
        "row_ratio": "Intercrop 2 rows in the wide inter-row space",
        "mechanism": "Black gram uses the open cane inter-row space in the first 2-3 months, fixes nitrogen and is harvested before cane canopy closure.",
    },
    ("Sugarcane", "Green gram"): {
        "row_ratio": "Intercrop 2 rows in the wide inter-row space",
        "mechanism": "Green gram is a short-duration legume that uses early cane inter-row space and fixes nitrogen.",
    },
    ("Sugarcane", "Cowpea"): {
        "row_ratio": "Intercrop 2 rows in the wide inter-row space",
        "mechanism": "Cowpea covers the inter-row, fixes nitrogen and provides fodder before the cane canopy closes.",
    },
    ("Groundnut", "Pigeon pea"): {
        "row_ratio": "Main crop 3 rows : intercrop 1 row",
        "mechanism": "Pigeon pea is deep-rooted and continues after groundnut, using residual moisture and adding a second pulse harvest.",
    },
    ("Wheat", "Chickpea"): {
        "row_ratio": "Main crop 3 rows : intercrop 1 row",
        "mechanism": "Both are rabi crops with similar water needs; chickpea fixes nitrogen but is a weak competitor, so keep the intercrop row share low.",
    },
    ("Wheat", "Mustard"): {
        "row_ratio": "Main crop 4 rows : intercrop 1 row",
        "mechanism": "Mustard is used as a rabi border or strip intercrop for oilseed income; it competes strongly for moisture, so keep the strip narrow.",
    },
    ("Finger millet", "Pigeon pea"): {
        "row_ratio": "Main crop 2 rows : intercrop 1 row",
        "mechanism": "Pigeon pea's deep roots and nitrogen fixation complement finger millet's shallow root system in red-soil districts.",
    },
    ("Rice", "Black gram"): {
        "row_ratio": "Relay / bund planting, not an in-field intercrop",
        "mechanism": "Black gram is usually relayed into standing rice or planted on bunds late in the season; it is not a true mixed intercrop with rice.",
    },
}

# Pairs that are commonly attempted but agronomically weak.
PAIR_CAUTIONS = {
    ("Wheat", "Mustard"): "Mustard is a strong competitor for moisture and is often better as a border strip than a mixed intercrop.",
    ("Rice", "Black gram"): "Rice is normally grown as a sole crop; treat this as relay cropping rather than intercropping.",
    ("Maize", "Pearl millet"): "Two tall cereals compete for the same light, water and nutrients with no nitrogen benefit.",
    ("Sorghum", "Maize"): "Two tall cereals compete for the same resources and share pests; there is no complementary niche.",
    ("Cotton", "Maize"): "Both are tall, long-duration crops that compete for light and water; maize can also host cotton pests.",
    ("Sugarcane", "Maize"): "Long-duration tall crops overlap and compete for light and water; sugarcane is usually intercropped with a short legume instead.",
}

# ---------------------------------------------------------------------------
# Residue conversion methods
# ---------------------------------------------------------------------------
# mass_factor: estimated output mass per kg of fresh residue (None = no
# measured output estimate is available, so nothing is claimed).
# Only residues that list a method in best_uses can be recommended for it.

METHODS = {
    "compost": {
        "label": "Composting",
        "output_label": "Finished compost",
        "mass_factor": 0.30,
        "duration": "60–90 days",
        "requirements": [
            "Residue chopped to 2–5 cm",
            "Nitrogen source (cattle dung, slurry or a legume residue)",
            "Water for 50–60% moisture",
            "Turning space and a cover for heavy rain",
        ],
        "benefits": [
            "Returns carbon and nutrients to the field as stable organic matter",
            "Uses mixed residues, including cereal straw",
            "Reduces the volume of residue that would otherwise be burned",
        ],
        "safety": [
            "Do not compost diseased or pesticide-treated material for food-crop use",
            "Turn regularly to avoid anaerobic, foul-smelling piles",
        ],
        "evidence": "Established extension practice; output ratio is an assumed mass-loss estimate, not a measured yield.",
    },
    "vermicompost": {
        "label": "Vermicomposting",
        "output_label": "Vermicompost",
        "mass_factor": 0.28,
        "duration": "45–60 days",
        "requirements": [
            "Pre-decomposed residue (partial composting first)",
            "Earthworm stock and moist shaded beds",
            "Cattle dung or another nitrogen source",
            "Temperature kept below about 35 °C",
        ],
        "benefits": [
            "Produces a finer, nutrient-enriched compost",
            "Good use of legume haulms and soft vegetable residues",
        ],
        "safety": [
            "Avoid fresh, oily or pesticide-treated material",
            "Keep beds shaded and moist; dry beds kill the worms",
        ],
        "evidence": "Established extension practice; output ratio is an assumed mass-loss estimate.",
    },
    "mulch": {
        "label": "Surface mulching",
        "output_label": "Mulch applied (as-is)",
        "mass_factor": 1.0,
        "duration": "Immediate use",
        "requirements": [
            "Residue spread 5–10 cm thick on the soil surface",
            "No incorporation, minimal disturbance",
        ],
        "benefits": [
            "Cuts evaporation and conserves soil moisture",
            "Reduces erosion and weed growth",
            "Residue breaks down in place and feeds soil organic matter",
        ],
        "safety": [
            "In flood-prone or poorly drained fields, heavy mulch can trap moisture and harbour pests",
            "Watch for termite activity and fire risk in dry districts",
            "Do not mulch with material carrying serious disease",
        ],
        "evidence": "Established conservation-agriculture practice; moisture benefit depends on rainfall and soil, so no yield gain is claimed.",
    },
    "biogas": {
        "label": "Biogas feedstock",
        "output_label": "Digestate slurry returned",
        "mass_factor": 0.75,
        "duration": "30–45 day digester retention",
        "requirements": [
            "Working biogas plant with water supply",
            "Chopped residue mixed with cattle dung",
            "Daily feeding and slurry handling",
        ],
        "benefits": [
            "Cooking gas replaces firewood or LPG",
            "Digestate is a nutrient-rich slurry for the field",
        ],
        "safety": [
            "Most crop straw cannot be the sole feedstock; keep dung in the mix",
            "Never enter a digester; biogas is flammable and asphyxiating",
            "Avoid pesticide-contaminated residue in the digester",
        ],
        "evidence": "Established practice where a plant exists; gas volume is not estimated because it depends on digester design and feed mix.",
    },
    "biochar": {
        "label": "Biochar production",
        "output_label": "Biochar",
        "mass_factor": 0.25,
        "duration": "1–2 days per batch",
        "requirements": [
            "Dry woody residue (cobs, stalks, husks, bagasse)",
            "Pyrolysis drum or kiln with a controlled air supply",
            "Water or soil to quench the char",
        ],
        "benefits": [
            "Stable carbon that persists in soil and improves water holding",
            "Uses residues that are otherwise burned in the field",
        ],
        "safety": [
            "Smoke and carbon monoxide are health hazards — never run a kiln indoors",
            "Do not use pesticide-soaked or painted material",
            "Charge biochar with compost or slurry before field use",
        ],
        "evidence": "Established practice; the mass factor is an assumed char yield, not a measured result.",
    },
    "livestock_feed": {
        "label": "Livestock feed / fodder",
        "output_label": "Feed material (as-is)",
        "mass_factor": 1.0,
        "duration": "Immediate use, with storage",
        "requirements": [
            "Clean, dry, mould-free residue",
            "Feed ration balanced with other fodder",
            "Dry storage under cover",
        ],
        "benefits": [
            "Reduces purchased fodder cost where residue is palatable",
            "Good use of legume haulms and maize leaves",
        ],
        "safety": [
            "Never feed mouldy haulms — aflatoxin risk, especially in groundnut",
            "Do not feed residue from a field treated with a pesticide labelled unsafe for fodder",
            "Rice and wheat straw are low-digestibility; treat or supplement before feeding",
        ],
        "evidence": "Established practice; feed value depends on variety, harvest timing and storage, so no weight gain is claimed.",
    },
}
