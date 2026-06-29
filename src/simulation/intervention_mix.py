import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from scipy.integrate import odeint

from src.config import TABLES_DIR, FIGURES_DIR


# ============================================================
# KANO MALARIA INTERVENTION MIXES
# Cumulative cases, cases averted, cost, and cost per case averted
# Two-year prediction period
# ============================================================


# ------------------------------------------------------------
# 1. POPULATION AND FIXED PARAMETERS
# ------------------------------------------------------------

Nh0 = 3665130
Nm0 = 15 * Nh0

mu_m = 30 / 42
mu_h = 1 / (70 * 12)

lamda_h = 2.17 * Nh0 / (100 * 12)
lamda_m = mu_m * Nm0

gamma_h = 30 / 10

theta_smc = 1.0
xi_smc = 30 / 28


# ------------------------------------------------------------
# 2. FITTED MODEL PARAMETERS
# ------------------------------------------------------------

alpha_h = 5.8727747724199215
delta_h = 0.266552216

beta_h = 7.62025925
beta_m = 11.10040838

sigma_h = 0.36740775
sigma_m = 6.51275813

amp = 0.13912279
omega = 0.61276577
phi = 4.94906684


# ------------------------------------------------------------
# 3. INITIAL CONDITIONS
# ------------------------------------------------------------

y0 = [
    300295.3455870501,     # Sh
    3298617.0,             # P_smc
    25660.35639452424,     # Eh
    38675.0,               # Ih
    1882.2980184251483,    # Rh
    54123108.16426387,     # Sm
    70748.16741284482,     # Em
    783093.6683232895,     # Im
    38675.0                # Inc
]


# ------------------------------------------------------------
# 4. MALARIA TRANSMISSION MODEL
# ------------------------------------------------------------

def malaria_model(y, t, params):
    """
    Seasonal malaria transmission model.
    """

    Sh, P_smc, Eh, Ih, Rh, Sm, Em, Im, Inc = y

    LLIN = params["LLIN"]
    IRS = params["IRS"]
    L = params["L"]
    EMS = params["EMS"]

    beta_h = params["beta_h"]
    beta_m = params["beta_m"]
    sigma_h = params["sigma_h"]
    sigma_m = params["sigma_m"]
    amp = params["amp"]
    omega = params["omega"]
    phi = params["phi"]

    Nh = Sh + P_smc + Eh + Ih + Rh
    Nm = Sm + Em + Im

    Nh = max(Nh, 1)
    Nm = max(Nm, 1)

    season_factor = 1 + amp * np.cos(omega * t + phi)

    beta_h_t = beta_h * season_factor
    beta_m_t = beta_m * season_factor

    dSh = (
        lamda_h
        - (1 - LLIN) * beta_h_t * Sh * Im / Nm
        + alpha_h * Rh
        + xi_smc * P_smc
        - (mu_h + theta_smc) * Sh
    )

    dP_smc = (
        theta_smc * Sh
        - (xi_smc + mu_h) * P_smc
    )

    dEh = (
        (1 - LLIN) * beta_h_t * Sh * Im / Nm
        - (sigma_h + mu_h) * Eh
    )

    dIh = (
        sigma_h * Eh
        - (gamma_h + mu_h + delta_h) * Ih
    )

    dRh = (
        gamma_h * Ih
        - (alpha_h + mu_h) * Rh
    )

    dSm = (
        (1 - L - EMS) * lamda_m
        - (1 - LLIN) * beta_m_t * Sm * Ih / Nh
        - (mu_m + LLIN + IRS + EMS) * Sm
    )

    dEm = (
        (1 - LLIN) * beta_m_t * Sm * Ih / Nh
        - (sigma_m + LLIN + IRS + EMS + mu_m) * Em
    )

    dIm = (
        sigma_m * Em
        - (LLIN + IRS + EMS + mu_m) * Im
    )

    dInc = sigma_h * Eh

    return [
        dSh,
        dP_smc,
        dEh,
        dIh,
        dRh,
        dSm,
        dEm,
        dIm,
        dInc
    ]


# ------------------------------------------------------------
# 5. FUNCTION TO RUN ONE SCENARIO
# ------------------------------------------------------------

def run_scenario(LLIN_value, IRS_value, L_value, EMS_value=0):
    """
    Run one intervention scenario and return cumulative cases
    during the two-year prediction period.
    """

    params = {
        "LLIN": LLIN_value,
        "IRS": IRS_value,
        "L": L_value,
        "EMS": EMS_value,
        "beta_h": beta_h,
        "beta_m": beta_m,
        "sigma_h": sigma_h,
        "sigma_m": sigma_m,
        "amp": amp,
        "omega": omega,
        "phi": phi
    }

    # 0 to 96 months
    # 0-72 months = historical/fitting period
    # 73-96 months = two-year prediction period
    times = np.arange(0, 97, 1)

    output = odeint(
        malaria_model,
        y0,
        times,
        args=(params,)
    )

    output_df = pd.DataFrame(
        output,
        columns=[
            "Sh",
            "P_smc",
            "Eh",
            "Ih",
            "Rh",
            "Sm",
            "Em",
            "Im",
            "Inc"
        ]
    )

    output_df.insert(0, "time", times)

    monthly_incidence = np.diff(output_df["Inc"].values)

    # R used monthly_incidence[73:96].
    # In Python, this is index 72 to 95.
    two_year_cases = monthly_incidence[72:96]

    cumulative_cases_2yrs = np.nansum(two_year_cases)

    return cumulative_cases_2yrs


# ------------------------------------------------------------
# 6. DEFINE INTERVENTION SCENARIOS
# ------------------------------------------------------------

def define_scenarios():
    """
    Define intervention scenarios.
    """

    scenarios = pd.DataFrame({
        "Scenario": [
            "Baseline",
            "LLIN=63%, IRS=10%, L=10%",
            "LLIN=63%, IRS=20%, L=20%",
            "LLIN=63%, IRS=30%, L=15%",
            "LLIN=70%, IRS=10%, L=10%",
            "LLIN=80%, IRS=20%, L=20%"
        ],
        "LLIN": [0.63, 0.63, 0.63, 0.63, 0.70, 0.80],
        "IRS": [0.00, 0.10, 0.20, 0.30, 0.10, 0.20],
        "L": [0.00, 0.10, 0.20, 0.15, 0.10, 0.20],
        "EMS": [0.00, 0.00, 0.00, 0.00, 0.00, 0.00]
    })

    return scenarios


# ------------------------------------------------------------
# 7. RUN ALL SCENARIOS
# ------------------------------------------------------------

def run_intervention_mixes():
    """
    Run all intervention scenarios and calculate cases averted,
    costs, and cost per case averted.
    """

    scenarios = define_scenarios()

    scenarios["Cumulative_cases_2yrs"] = scenarios.apply(
        lambda row: run_scenario(
            LLIN_value=row["LLIN"],
            IRS_value=row["IRS"],
            L_value=row["L"],
            EMS_value=row["EMS"]
        ),
        axis=1
    )

    baseline_cases = scenarios.loc[
        scenarios["Scenario"] == "Baseline",
        "Cumulative_cases_2yrs"
    ].iloc[0]

    scenarios["Cases_averted"] = baseline_cases - scenarios["Cumulative_cases_2yrs"]

    scenarios.loc[
        scenarios["Scenario"] == "Baseline",
        "Cases_averted"
    ] = 0

    scenarios["Cumulative_cases_2yrs"] = scenarios["Cumulative_cases_2yrs"].round(0)
    scenarios["Cases_averted"] = scenarios["Cases_averted"].round(0)

    # --------------------------------------------------------
    # COST ASSUMPTIONS
    # Replace these values with your actual costs
    # --------------------------------------------------------

    cost_LLIN_per_person = 0
    cost_IRS_per_person = 0
    cost_L_per_person = 0
    cost_EMS_per_person = 0

    target_population = Nh0

    scenarios["LLIN_cost"] = scenarios["LLIN"] * target_population * cost_LLIN_per_person
    scenarios["IRS_cost"] = scenarios["IRS"] * target_population * cost_IRS_per_person
    scenarios["L_cost"] = scenarios["L"] * target_population * cost_L_per_person
    scenarios["EMS_cost"] = scenarios["EMS"] * target_population * cost_EMS_per_person

    scenarios["Total_cost"] = (
        scenarios["LLIN_cost"]
        + scenarios["IRS_cost"]
        + scenarios["L_cost"]
        + scenarios["EMS_cost"]
    )

    scenarios["Cost_per_case_averted"] = np.where(
        scenarios["Cases_averted"] > 0,
        scenarios["Total_cost"] / scenarios["Cases_averted"],
        np.nan
    )

    results_table = scenarios[
        [
            "Scenario",
            "LLIN",
            "IRS",
            "L",
            "EMS",
            "Cumulative_cases_2yrs",
            "Cases_averted",
            "LLIN_cost",
            "IRS_cost",
            "L_cost",
            "EMS_cost",
            "Total_cost",
            "Cost_per_case_averted"
        ]
    ]

    return results_table


# ------------------------------------------------------------
# 8. SAVE RESULTS TABLE
# ------------------------------------------------------------

def save_results_table(results_table):
    """
    Save results table to Excel and CSV.
    """

    TABLES_DIR.mkdir(parents=True, exist_ok=True)

    excel_path = TABLES_DIR / "Kano_intervention_mix_cases_averted_cost.xlsx"
    csv_path = TABLES_DIR / "Kano_intervention_mix_cases_averted_cost.csv"

    results_table.to_excel(excel_path, index=False)
    results_table.to_csv(csv_path, index=False)

    return excel_path, csv_path


# ------------------------------------------------------------
# 9. BAR PLOT: CASES AVERTED
# ------------------------------------------------------------

def plot_cases_averted(results_table):
    """
    Save bar plot for cases averted.
    """

    FIGURES_DIR.mkdir(parents=True, exist_ok=True)

    figure_path = FIGURES_DIR / "Kano_cases_averted_barplot.png"

    plot_data = results_table.copy()

    ymax = plot_data["Cases_averted"].max() * 1.15

    fig, ax = plt.subplots(figsize=(12, 8))

    bars = ax.bar(
        plot_data["Scenario"],
        plot_data["Cases_averted"],
        edgecolor="gray"
    )

    ax.set_ylim(0, ymax)
    ax.set_ylabel("Cases Averted")
    ax.set_xlabel("Scenarios")
    ax.set_title(
        "Cumulative Malaria Incidence Averted for Different Scenarios "
        "(Kano State) Over a Two Year Period",
        fontsize=10
    )

    ax.grid(
        axis="y",
        linestyle=":",
        alpha=0.7
    )

    ax.tick_params(axis="x", rotation=45)

    for label in ax.get_xticklabels():
        label.set_horizontalalignment("right")

    # Y-axis in millions
    yticks = ax.get_yticks()
    ax.set_yticks(yticks)
    ax.set_yticklabels([round(y / 1e6, 1) for y in yticks])
    ax.set_ylabel("Cases Averted (x10^6)")

    # Add values on top of bars
    for bar in bars:
        height = bar.get_height()

        ax.text(
            bar.get_x() + bar.get_width() / 2,
            height,
            f"{height:.0f}",
            ha="center",
            va="bottom",
            fontsize=8
        )

    plt.tight_layout()
    plt.savefig(
        figure_path,
        dpi=300,
        bbox_inches="tight"
    )
    plt.show()

    return figure_path


# ------------------------------------------------------------
# 10. FULL WORKFLOW
# ------------------------------------------------------------

def run_full_intervention_mix_analysis():
    """
    Run scenarios, save table, save figure, and return outputs.
    """

    results_table = run_intervention_mixes()

    excel_path, csv_path = save_results_table(results_table)

    figure_path = plot_cases_averted(results_table)

    return {
        "results_table": results_table,
        "excel_path": excel_path,
        "csv_path": csv_path,
        "figure_path": figure_path
    }