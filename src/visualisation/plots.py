import matplotlib.pyplot as plt
import pandas as pd
import matplotlib.dates as mdates


def plot_time_series_numeric(
    time1,
    children_u5,
    pregnant_women,
    above_5,
    output_path=None
):
    """
    Plot malaria incidence using numeric month values.
    """

    plt.figure(figsize=(10, 6))

    plt.plot(time1, children_u5, marker="o", linestyle="-", color="b", label="Children Under 5")
    plt.plot(time1, pregnant_women, marker="o", linestyle="-", color="g", label="Pregnant Women")
    plt.plot(time1, above_5, marker="o", linestyle="-", color="r", label="Above 5 Years")

    plt.title("Time Series Plot of Malaria Incidence Cases")
    plt.xlabel("Time")
    plt.ylabel("Incidence Cases")
    plt.legend()
    plt.grid(True)
    plt.tight_layout()

    if output_path is not None:
        plt.savefig(output_path, dpi=300, bbox_inches="tight")

    plt.show()


def plot_time_series_dates(
    children_u5,
    pregnant_women,
    above_5,
    start_date="2020-01-01",
    output_path=None
):
    """
    Plot malaria incidence using calendar dates.
    """

    n_months = len(children_u5)

    time_dates = pd.date_range(
        start=start_date,
        periods=n_months,
        freq="MS"
    )

    plt.figure(figsize=(12, 6))

    plt.plot(time_dates, children_u5, marker="o", linestyle="-", color="b", label="Children Under 5")
    plt.plot(time_dates, pregnant_women, marker="o", linestyle="-", color="g", label="Pregnant Women")
    plt.plot(time_dates, above_5, marker="o", linestyle="-", color="r", label="Above 5 Years")

    plt.title("Time Series Plot of Malaria Incidence Cases")
    plt.xlabel("Time")
    plt.ylabel("Incidence Cases")
    plt.legend()
    plt.grid(True)

    plt.xticks(
        ticks=time_dates,
        labels=[date.strftime("%b %Y") for date in time_dates],
        rotation=90
    )

    plt.tight_layout()

    if output_path is not None:
        plt.savefig(output_path, dpi=300, bbox_inches="tight")

    plt.show()


def plot_fitted_model(
    time1,
    children_u5,
    estimated_incidence,
    title="(SEIR)_human--(SEI)_vector Model Simulation",
    output_path=None
):
    """
    Plot actual incidence against estimated model incidence.
    """

    plt.figure(figsize=(10, 6))

    plt.scatter(time1, children_u5, c="red", label="Actual Incidence")
    plt.plot(time1, estimated_incidence, label="Estimated Incidence")

    plt.xlabel("Time (Months)")
    plt.ylabel("Malaria Incidence")
    plt.title(title)
    plt.legend()
    plt.grid(True)
    plt.tight_layout()

    if output_path is not None:
        plt.savefig(output_path, dpi=300, bbox_inches="tight")

    plt.show()


def plot_prediction_numeric(
    time1,
    children_u5,
    IncEst,
    output_path=None
):
    """
    Plot observed data and predicted incidence using numeric time.
    """

    prediction_time = range(1, len(IncEst) + 1)

    plt.figure(figsize=(10, 6))

    plt.plot(time1, children_u5, marker="o", linestyle="-", color="b", label="Observed Children Under 5")
    plt.plot(prediction_time, IncEst, linestyle="-", color="r", label="Estimated Incidence")

    plt.title("Two-Year Prediction for Kano State Malaria Incidence")
    plt.xlabel("Time")
    plt.ylabel("Incidence Cases")
    plt.legend()
    plt.grid(True)
    plt.tight_layout()

    if output_path is not None:
        plt.savefig(output_path, dpi=300, bbox_inches="tight")

    plt.show()


def plot_prediction_dates(
    children_u5,
    IncEst,
    observed_start_date="2020-01-01",
    prediction_start_date="2025-12-01",
    output_path=None
):
    """
    Plot observed data and predicted incidence using calendar dates.
    """

    observed_dates = pd.date_range(
        start=observed_start_date,
        periods=len(children_u5),
        freq="MS"
    )

    prediction_dates = pd.date_range(
        start=observed_start_date,
        periods=len(IncEst),
        freq="MS"
    )

    plt.figure(figsize=(12, 6))

    plt.plot(observed_dates, children_u5, marker="o", linestyle="-", color="b", label="Children Under 5")
    plt.plot(prediction_dates, IncEst, linestyle="-", color="r", label="Estimated Incidence")

    plt.axvline(
        x=pd.Timestamp(prediction_start_date),
        color="black",
        linestyle="--",
        label="Prediction Start"
    )

    plt.gca().xaxis.set_major_formatter(mdates.DateFormatter("%b %Y"))
    plt.gca().xaxis.set_major_locator(mdates.MonthLocator(interval=6))
    plt.gcf().autofmt_xdate()

    plt.title("Two Years Prediction for Kano State Malaria Incidence")
    plt.xlabel("Time (Months)")
    plt.ylabel("Incidence Cases")
    plt.legend()
    plt.grid(True)
    plt.tight_layout()

    if output_path is not None:
        plt.savefig(output_path, dpi=300, bbox_inches="tight")

    plt.show()