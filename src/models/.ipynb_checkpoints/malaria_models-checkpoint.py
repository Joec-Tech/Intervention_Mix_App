import numpy as np

from src.config import (
    Nh0,
    Nm0,
    lamda_h,
    lamda_m,
    mu_h,
    mu_m,
    gamma_h,
    LLIN,
    L,
    IRS,
    EMS,
    theta_smc,
    xi_smc,
    Sh0_manual,
    P_smc0_manual,
    Eh0_manual,
    Ih0_manual,
    Rh0_manual,
    Sm0_manual,
    Em0_manual,
    Im0_manual,
    Inc0_manual
)


# ============================================================
# NON-SEASONAL SEIR HUMAN - SEI VECTOR MODEL
# ============================================================

def SEIRh_SEIm_Model(
    y,
    t,
    alpha_h,
    beta_h,
    beta_m,
    sigma_h,
    sigma_m,
    delta_h
):
    """
    SEIR-human and SEI-vector malaria transmission model.
    """

    Sh, P_smc, Eh, Ih, Rh, Sm, Em, Im, Inc = y

    Nh = Sh + P_smc + Eh + Ih + Rh
    Nm = Sm + Em + Im

    Nh = max(Nh, 1)
    Nm = max(Nm, 1)

    dShdt = (
        lamda_h
        - (1 - LLIN) * beta_h * Sh * Im / Nm
        + alpha_h * Rh
        + xi_smc * P_smc
        - (mu_h + theta_smc) * Sh
    )

    dP_smcdt = (
        theta_smc * Sh
        - xi_smc * P_smc
    )

    dEhdt = (
        (1 - LLIN) * beta_h * Sh * Im / Nm
        - (sigma_h + mu_h) * Eh
    )

    dIhdt = (
        sigma_h * Eh
        - (gamma_h + mu_h + delta_h) * Ih
    )

    dRhdt = (
        gamma_h * Ih
        - (alpha_h + mu_h) * Rh
    )

    dSmdt = (
        (1 - L - EMS) * lamda_m
        - (1 - LLIN) * beta_m * Sm * Ih / Nh
        - (mu_m + LLIN + IRS + EMS) * Sm
    )

    dEmdt = (
        (1 - LLIN) * beta_m * Sm * Ih / Nh
        - (sigma_m + LLIN + IRS + EMS + mu_m) * Em
    )

    dImdt = (
        sigma_m * Em
        - (LLIN + IRS + EMS + mu_m) * Im
    )

    dIncdt = sigma_h * Eh

    return [
        dShdt,
        dP_smcdt,
        dEhdt,
        dIhdt,
        dRhdt,
        dSmdt,
        dEmdt,
        dImdt,
        dIncdt
    ]


# ============================================================
# SEASONAL SEIR HUMAN - SEI VECTOR MODEL
# ============================================================

def SEIRh_SEIm_Season_Model(
    y,
    t,
    beta_h,
    beta_m,
    sigma_h,
    sigma_m,
    amp,
    omega,
    phi,
    alpha_h,
    delta_h
):
    """
    Seasonal SEIR-human and SEI-vector malaria transmission model.
    """

    Sh, P_smc, Eh, Ih, Rh, Sm, Em, Im, Inc = y

    Nh = Sh + P_smc + Eh + Ih + Rh
    Nm = Sm + Em + Im

    Nh = max(Nh, 1)
    Nm = max(Nm, 1)

    seasonal_factor = 1 + amp * np.cos(omega * t + phi)

    beta_h_t = beta_h * seasonal_factor
    beta_m_t = beta_m * seasonal_factor

    dShdt = (
        lamda_h
        - (1 - LLIN) * beta_h_t * Sh * Im / Nm
        + alpha_h * Rh
        + xi_smc * P_smc
        - (mu_h + theta_smc) * Sh
    )

    dP_smcdt = (
        theta_smc * Sh
        - (xi_smc + mu_h) * P_smc
    )

    dEhdt = (
        (1 - LLIN) * beta_h_t * Sh * Im / Nm
        - (sigma_h + mu_h) * Eh
    )

    dIhdt = (
        sigma_h * Eh
        - (gamma_h + mu_h + delta_h) * Ih
    )

    dRhdt = (
        gamma_h * Ih
        - (alpha_h + mu_h) * Rh
    )

    dSmdt = (
        (1 - L - EMS) * lamda_m
        - (1 - LLIN) * beta_m_t * Sm * Ih / Nh
        - (mu_m + LLIN + IRS + EMS) * Sm
    )

    dEmdt = (
        (1 - LLIN) * beta_m_t * Sm * Ih / Nh
        - (sigma_m + LLIN + IRS + EMS + mu_m) * Em
    )

    dImdt = (
        sigma_m * Em
        - (LLIN + IRS + EMS + mu_m) * Im
    )

    dIncdt = sigma_h * Eh

    return [
        dShdt,
        dP_smcdt,
        dEhdt,
        dIhdt,
        dRhdt,
        dSmdt,
        dEmdt,
        dImdt,
        dIncdt
    ]


# ============================================================
# INITIAL CONDITIONS FROM FITTED PARAMETERS
# ============================================================

def build_initial_conditions(
    children_u5,
    eh0,
    rh0,
    em0,
    im0,
    p_smc0=0.9
):
    """
    Build initial condition vector from fitted parameter values.

    Order:
    [Sh, P_smc, Eh, Ih, Rh, Sm, Em, Im, Inc]
    """

    ih0 = children_u5[0] / Nh0

    sh0 = 1 - (p_smc0 + eh0 + ih0 + rh0)
    sm0 = 1 - (em0 + im0)

    Sh0 = sh0 * Nh0
    P_smc0 = p_smc0 * Nh0
    Eh0 = eh0 * Nh0
    Ih0 = ih0 * Nh0
    Rh0 = rh0 * Nh0

    Sm0 = sm0 * Nm0
    Em0 = em0 * Nm0
    Im0 = im0 * Nm0

    y0 = [
        Sh0,
        P_smc0,
        Eh0,
        Ih0,
        Rh0,
        Sm0,
        Em0,
        Im0,
        Ih0
    ]

    return y0


# ============================================================
# MANUAL INITIAL CONDITIONS YOU SUPPLIED
# ============================================================

def build_manual_initial_conditions():
    """
    Build initial condition vector from manually supplied values.
    """

    y0 = [
        Sh0_manual,
        P_smc0_manual,
        Eh0_manual,
        Ih0_manual,
        Rh0_manual,
        Sm0_manual,
        Em0_manual,
        Im0_manual,
        Inc0_manual
    ]

    return y0