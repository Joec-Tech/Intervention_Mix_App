import numpy as np

def load_kano_data(file_path):
    """
    Load Kano malaria incidence data from the text file.

    The expected column order is:
    1. period/month
    2. pregnant women
    3. children under 5
    4. above 5 years
    5. total cases
    """

    data = np.loadtxt(
        file_path,
        skiprows=1,
        dtype=np.float64
    )

    time1 = data[:, 0]
    pregnant_women = data[:, 1]
    children_u5 = data[:, 2]
    above_5 = data[:, 3]
    total_cases = data[:, 4]

    ztime = np.hstack((0, time1))

    return {
        "data": data,
        "time1": time1,
        "ztime": ztime,
        "pregnant_women": pregnant_women,
        "children_u5": children_u5,
        "above_5": above_5,
        "total_cases": total_cases
    }