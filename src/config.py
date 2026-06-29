from pathlib import Path


# ============================================================
# PROJECT PATHS
# ============================================================

PROJECT_ROOT = Path(__file__).resolve().parents[1]

DATA_FILE = PROJECT_ROOT / "data" / "raw" / "kano_malaria_incidence_2020_2025.txt"


OUTPUT_DIR = PROJECT_ROOT / "outputs"
FIGURES_DIR = OUTPUT_DIR / "figures"
TABLES_DIR = OUTPUT_DIR / "tables"

SHAPEFILE_PATH = PROJECT_ROOT / "data" / "shapefiles" / "shps"/"sdr_subnational_boundaries2.shp"

# ============================================================
# KANO STATE PARAMETERS
# ============================================================

Nh0 = 3665130                 # population of children under 5 in Kano State
Nm0 = 15 * Nh0                # mosquito population

mu_m = 30.0 / 42              # mosquito death rate
mu_h = 1 / (70 * 12)          # human death rate

lamda_h = 2.17 * Nh0 / (100 * 12)
lamda_m = mu_m * Nm0

gamma_h = 30.0 / 10           # recovery rate

LLIN = 0.63
L = 0
IRS = 0
SMC = 0
EMS = 0

theta_smc = 1.0
xi_smc = 30.0 / 28

p_smc0_default = 0.9


# ============================================================
# MANUAL INITIAL VALUES
# ============================================================

Im0_manual = 783093
Sm0_manual = 54123108
Em0_manual = 70748

Sh0_manual = 300295
P_smc0_manual = 3298617
Eh0_manual = 25660
Ih0_manual = 38675
Rh0_manual = 1882

Inc0_manual = Ih0_manual

# ==========================================================
# Shapefile
# =========================================================
