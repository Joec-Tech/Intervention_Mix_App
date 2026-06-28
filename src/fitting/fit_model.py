import numpy as np
from scipy.integrate import odeint
from scipy.optimize import curve_fit

from src.config import Nh0, Nm0

from src.models.malaria_models import (
    SEIRh_SEIm_Model,
    SEIRh_SEIm_Season_Model
)


# ============================================================
# FUNCTION FOR FITTING NON-SEASONAL MODEL
# ============================================================

def make_curve_fit_function(children_u5, ztime, p_smc0=0.9):
    """
    Create the function used by curve_fit for the non-seasonal model.
    """

    def func(
        xdata,
        eh0,
        rh0,
        em0,
        im0,
        alpha_h,
        beta_h,
        beta_m,
        sigma_h,
        sigma_m,
        delta_h
    ):

        ih0 = children_u5[0] / Nh0

        sh0 = 1 - (eh0 + ih0 + rh0 + p_smc0)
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
            0
        ]

        parameters = (
            alpha_h,
            beta_h,
            beta_m,
            sigma_h,
            sigma_m,
            delta_h
        )

        solution = odeint(
            SEIRh_SEIm_Model,
            y0,
            ztime,
            args=parameters
        )

        Sh, P_smc, Eh, Ih, Rh, Sm, Em, Im, CumInc = solution.T

        Inc = np.diff(CumInc)

        return Inc

    return func


# ============================================================
# FIT NON-SEASONAL MODEL
# ============================================================

def fit_nonseasonal_model(func, time1, children_u5):
    """
    Fit the non-seasonal SEIR-SEI model.
    """

    initial_guess = [
        0.001,   # eh0
        0.001,   # rh0
        0.001,   # em0
        0.01,    # im0
        0.5,     # alpha_h
        0.5,     # beta_h
        0.5,     # beta_m
        2.0,     # sigma_h
        2.0,     # sigma_m
        0.001    # delta_h
    ]

    lower_bounds = [
        0.0,
        0.0,
        0.0,
        0.0,
        0.0,
        0.0,
        0.0,
        0.0,
        0.0,
        0.0
    ]

    upper_bounds = [
        0.01,
        0.01,
        0.01,
        0.1,
        10.0,
        10.0,
        10.0,
        10.0,
        10.0,
        10.0
    ]

    popt, pcov = curve_fit(
        func,
        time1,
        children_u5,
        p0=initial_guess,
        bounds=(lower_bounds, upper_bounds),
        maxfev=100000
    )

    stderr = np.sqrt(np.diag(pcov))

    lower = popt - 2 * stderr
    upper = popt + 2 * stderr

    estimated_incidence = func(time1, *popt)

    results = {
        "popt": popt,
        "pcov": pcov,
        "stderr": stderr,
        "lower": lower,
        "upper": upper,
        "estimated_incidence": estimated_incidence
    }

    return results


# ============================================================
# EXTRACT FITTED PARAMETERS
# ============================================================

def extract_fitted_parameters(popt):
    """
    Extract fitted parameters from popt.
    """

    fitted_parameters = {
        "eh0": popt[0],
        "rh0": popt[1],
        "em0": popt[2],
        "im0": popt[3],
        "alpha_h": popt[4],
        "beta_h": popt[5],
        "beta_m": popt[6],
        "sigma_h": popt[7],
        "sigma_m": popt[8],
        "delta_h": popt[9]
    }

    return fitted_parameters


# ============================================================
# FUNCTION FOR FITTING SEASONAL MODEL
# ============================================================

def make_seasonal_curve_fit_function(
    y0,
    ztime,
    alpha_h,
    delta_h
):
    """
    Create the function used by curve_fit for the seasonal model.

    alpha_h and delta_h are taken from the non-seasonal fitted model.
    """

    def func_season(
        xdata,
        beta_h,
        beta_m,
        sigma_h,
        sigma_m,
        amp,
        omega,
        phi
    ):

        parameters = (
            beta_h,
            beta_m,
            sigma_h,
            sigma_m,
            amp,
            omega,
            phi,
            alpha_h,
            delta_h
        )

        solution = odeint(
            SEIRh_SEIm_Season_Model,
            y0,
            ztime,
            args=parameters
        )

        Sh, P_smc, Eh, Ih, Rh, Sm, Em, Im, CumInc = solution.T

        Inc = np.diff(CumInc)

        return Inc

    return func_season


# ============================================================
# FIT SEASONAL MODEL
# ============================================================

def fit_seasonal_model(func_season, time1, children_u5):
    """
    Fit the seasonal SEIR-SEI model.
    """

    initial_guess = [
        0.5,          # beta_h
        0.5,          # beta_m
        0.5,          # sigma_h
        2.0,          # sigma_m
        0.5,          # amp
        np.pi / 6,    # omega
        0.5           # phi
    ]

    lower_bounds = [
        0.0,
        0.0,
        0.0,
        0.0,
        0.0,
        0.0,
        0.0
    ]

    upper_bounds = [
        10.0,
        15.0,
        1.0,
        8.0,
        2.0,
        1.0,
        2 * np.pi
    ]

    popt, pcov = curve_fit(
        func_season,
        time1,
        children_u5,
        p0=initial_guess,
        bounds=(lower_bounds, upper_bounds),
        maxfev=100000
    )

    stderr = np.sqrt(np.diag(pcov))

    lower = popt - 2 * stderr
    upper = popt + 2 * stderr

    estimated_incidence = func_season(time1, *popt)

    results = {
        "popt": popt,
        "pcov": pcov,
        "stderr": stderr,
        "lower": lower,
        "upper": upper,
        "estimated_incidence": estimated_incidence
    }

    return results


# ============================================================
# PREDICTION USING SEASONAL MODEL
# ============================================================

def predict_seasonal_incidence(
    y0,
    prediction_time,
    seasonal_parameters,
    alpha_h,
    delta_h
):
    """
    Predict malaria incidence using fitted seasonal parameters.
    """

    parameters = (
        seasonal_parameters[0],   # beta_h
        seasonal_parameters[1],   # beta_m
        seasonal_parameters[2],   # sigma_h
        seasonal_parameters[3],   # sigma_m
        seasonal_parameters[4],   # amp
        seasonal_parameters[5],   # omega
        seasonal_parameters[6],   # phi
        alpha_h,
        delta_h
    )

    output = odeint(
        SEIRh_SEIm_Season_Model,
        y0,
        prediction_time,
        args=parameters
    )

    Sh, P_smc, Eh, Ih, Rh, Sm, Em, Im, CumInc = output.T

    IncEst = np.diff(CumInc)

    return {
        "output": output,
        "IncEst": IncEst
    }