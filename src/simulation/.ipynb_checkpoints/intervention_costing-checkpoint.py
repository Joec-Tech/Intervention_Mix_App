import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from scipy.integrate import odeint

from src.config import TABLES_DIR, FIGURES_DIR


# ============================================================
# KANO MALARIA INTERVENTION MIXES
# Cost and Cases Averted for Different Scenarios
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
# 2. FITTED PARAMETERS FROM YOUR MODEL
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
    300295.3455870501,      # Sh
    3298617.0,              # P_smc
    25660.35639452424,      # Eh
    38675.0,                # Ih
    1882.2980184251483,     # Rh
    54123108.16426387,      # Sm
    70748.16741284482,      # Em
    783093.6683232895,      # Im
    38675.0                 # Inc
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
    Run one intervention scenario.

    Months 0 to 72 represent historical/fitting period.
    Months 73 to 96 represent the two-year prediction period.
    """

    params = {
        "LLIN": LLIN_value,
        "IRS": IRS_value,
        "L": L_value,
        "EMS": EMS_value
    }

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

    # R uses monthly_incidence[73:96].
    # Python index equivalent is [72:96].
    two_year_cases = monthly_incidence[72:96]

    cumulative_cases_2yrs = np.nansum(two_year_cases)

    return cumulative_cases_2yrs


# ------------------------------------------------------------
# 6. DEFINE SCENARIOS
# ------------------------------------------------------------

def define_scenarios():
    """
    Define malaria intervention scenarios.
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
# 7. RUN MODEL FOR ALL SCENARIOS
# ------------------------------------------------------------

def run_cost_and_cases_averted_analysis():
    """
    Run all scenarios, calculate cases averted, costs,
    and cost per case averted.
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
    # COSTING ASSUMPTIONS
    # --------------------------------------------------------

    cost_IRS_per_person = 8.26
    cost_L_per_person = 1.07

    target_population = Nh0

    scenarios["IRS_cost_USD"] = (
        scenarios["IRS"] * target_population * cost_IRS_per_person
    )

    scenarios["Larviciding_cost_USD"] = (
        scenarios["L"] * target_population * cost_L_per_person
    )

    scenarios["Total_cost_USD"] = (
        scenarios["IRS_cost_USD"]
        + scenarios["Larviciding_cost_USD"]
    )

    scenarios["Cost_per_case_averted_USD"] = np.where(
        scenarios["Cases_averted"] > 0,
        scenarios["Total_cost_USD"] / scenarios["Cases_averted"],
        np.nan
    )

    scenarios["IRS_cost_USD"] = scenarios["IRS_cost_USD"].round(0)
    scenarios["Larviciding_cost_USD"] = scenarios["Larviciding_cost_USD"].round(0)
    scenarios["Total_cost_USD"] = scenarios["Total_cost_USD"].round(0)
    scenarios["Cost_per_case_averted_USD"] = scenarios[
        "Cost_per_case_averted_USD"
    ].round(2)

    results_table = scenarios[
        [
            "Scenario",
            "LLIN",
            "IRS",
            "L",
            "EMS",
            "Cumulative_cases_2yrs",
            "Cases_averted",
            "IRS_cost_USD",
            "Larviciding_cost_USD",
            "Total_cost_USD",
            "Cost_per_case_averted_USD"
        ]
    ]

    return results_table


# ------------------------------------------------------------
# 8. SAVE RESULTS TABLES
# ------------------------------------------------------------

def save_results_tables(results_table):
    """
    Save final results and interpretation table.
    """

    TABLES_DIR.mkdir(parents=True, exist_ok=True)

    excel_path = TABLES_DIR / "Kano_cost_and_cases_averted_results.xlsx"
    csv_path = TABLES_DIR / "Kano_cost_and_cases_averted_results.csv"

    interpretation_path = TABLES_DIR / "Kano_cost_effectiveness_summary.csv"

    results_table.to_excel(excel_path, index=False)
    results_table.to_csv(csv_path, index=False)

    interpretation_table = results_table[
        [
            "Scenario",
            "Cases_averted",
            "Total_cost_USD",
            "Cost_per_case_averted_USD"
        ]
    ]

    interpretation_table.to_csv(
        interpretation_path,
        index=False
    )

    return excel_path, csv_path, interpretation_path, interpretation_table


# ------------------------------------------------------------
# 9. CASES AVERTED ONLY BAR PLOT
# ------------------------------------------------------------

def plot_cases_averted_only(results_table):
    """
    Save cases-averted-only bar plot.
    """

    FIGURES_DIR.mkdir(parents=True, exist_ok=True)

    figure_path = FIGURES_DIR / "Kano_cases_averted_barplot.png"

    ymax_cases = results_table["Cases_averted"].max() * 1.22

    fig, ax = plt.subplots(figsize=(13, 8.5))

    bars = ax.bar(
        results_table["Scenario"],
        results_table["Cases_averted"],
        edgecolor="gray"
    )

    ax.set_ylim(0, ymax_cases)
    ax.set_ylabel("Cases Averted (x10^6)")
    ax.set_xlabel("Scenarios")
    ax.set_title(
        "Cumulative Malaria Incidence Averted for Different Scenarios "
        "(Kano State)",
        fontsize=11
    )

    ax.grid(
        axis="y",
        linestyle=":",
        alpha=0.7
    )

    ax.tick_params(axis="x", rotation=60)

    for label in ax.get_xticklabels():
        label.set_horizontalalignment("right")
        label.set_fontsize(8)

    yticks = ax.get_yticks()
    ax.set_yticks(yticks)
    ax.set_yticklabels([round(y / 1e6, 1) for y in yticks])

    for bar in bars:
        height = bar.get_height()

        ax.text(
            bar.get_x() + bar.get_width() / 2,
            height,
            f"{height:,.0f}",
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
# 10. GROUPED BAR PLOT: COST AND CASES AVERTED
# ------------------------------------------------------------

def plot_cost_and_cases_averted(results_table):
    """
    Save grouped bar plot for cost and cases averted.
    """

    FIGURES_DIR.mkdir(parents=True, exist_ok=True)

    figure_path = FIGURES_DIR / "Kano_cost_and_cases_averted_plot.png"

    plot_data = results_table[
        results_table["Scenario"] != "Baseline"
    ].copy()

    scenarios = plot_data["Scenario"].values

    cost_values = plot_data["Total_cost_USD"].values
    cases_values = plot_data["Cases_averted"].values

    x = np.arange(len(scenarios))
    width = 0.35

    ymax_grouped = max(
        np.nanmax(cost_values),
        np.nanmax(cases_values)
    ) * 1.30

    fig, ax = plt.subplots(figsize=(13, 8.5))

    bars_cost = ax.bar(
        x - width / 2,
        cost_values,
        width,
        label="Cost (USD)",
        edgecolor="gray"
    )

    bars_cases = ax.bar(
        x + width / 2,
        cases_values,
        width,
        label="Cases Averted",
        edgecolor="gray"
    )

    ax.set_ylim(0, ymax_grouped)
    ax.set_ylabel("Value (x10^6)")
    ax.set_xlabel("Scenarios")
    ax.set_title("Cost and Cases Averted by Scenario")

    ax.set_xticks(x)
    ax.set_xticklabels(
        scenarios,
        rotation=60,
        ha="right",
        fontsize=8
    )

    ax.grid(
        axis="y",
        linestyle=":",
        alpha=0.7
    )

    ax.legend()

    yticks = ax.get_yticks()
    ax.set_yticks(yticks)
    ax.set_yticklabels([round(y / 1e6, 1) for y in yticks])

    for bar in bars_cost:
        height = bar.get_height()

        ax.text(
            bar.get_x() + bar.get_width() / 2,
            height,
            f"${height:,.0f}",
            ha="center",
            va="bottom",
            fontsize=7
        )

    for bar in bars_cases:
        height = bar.get_height()

        ax.text(
            bar.get_x() + bar.get_width() / 2,
            height,
            f"{height:,.0f}",
            ha="center",
            va="bottom",
            fontsize=7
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
# 11. FULL WORKFLOW
# ------------------------------------------------------------

def run_full_cost_effectiveness_analysis():
    """
    Run scenarios, save tables, save plots, and return all outputs.
    """

    results_table = run_cost_and_cases_averted_analysis()

    excel_path, csv_path, interpretation_path, interpretation_table = save_results_tables(
        results_table
    )

    cases_plot_path = plot_cases_averted_only(results_table)

    grouped_plot_path = plot_cost_and_cases_averted(results_table)

    outputs = {
        "results_table": results_table,
        "interpretation_table": interpretation_table,
        "excel_path": excel_path,
        "csv_path": csv_path,
        "interpretation_path": interpretation_path,
        "cases_plot_path": cases_plot_path,
        "grouped_plot_path": grouped_plot_path
    }

    return outputs