import re

import geopandas as gpd
import pandas as pd
import matplotlib.pyplot as plt
from matplotlib.patches import Patch

from src.config import FIGURES_DIR


def clean_name(x):
    """
    Clean state names to improve merging between shapefile and malaria data.
    """

    x = str(x).lower().strip()

    if "federal capital" in x or x in ["fct", "abuja", "fct abuja", "abuja fct"]:
        return "fctabuja"

    x = x.replace("state", "")
    x = x.replace("&", "and")
    x = re.sub(r"[^a-z]", "", x)

    replacements = {
        "nassarawa": "nasarawa",
        "federalcapitalterritory": "fctabuja",
        "federalcapitalterritoryabuja": "fctabuja",
        "abuja": "fctabuja",
        "fct": "fctabuja"
    }

    return replacements.get(x, x)


def classify_percent(x):
    """
    Classify malaria percentage values for map legend.
    """

    if pd.isna(x):
        return None
    elif 3 <= x <= 10:
        return "3 - 10%"
    elif 11 <= x <= 20:
        return "11 - 20%"
    elif 21 <= x <= 30:
        return "21 - 30%"
    elif 31 <= x <= 40:
        return "31 - 40%"
    elif 41 <= x <= 49:
        return "41 - 49%"
    else:
        return None


def plot_nigeria_malaria_percent_map(
    shapefile_path,
    state_col="REGNAME",
    output_path=None
):
    """
    Plot Nigeria malaria percentage map using a state-level shapefile.
    """

    # ---------------------------------------------------
    # 1. Read Nigeria shapefile
    # ---------------------------------------------------

    gdf = gpd.read_file(shapefile_path)

    print("Shapefile columns:")
    print(gdf.columns.tolist())

    if state_col not in gdf.columns:
        raise ValueError(
            f"Column '{state_col}' not found. Available columns are: {gdf.columns.tolist()}"
        )

    print("Using state column:", state_col)

    if gdf.crs is not None:
        gdf = gdf.to_crs(epsg=4326)

    # ---------------------------------------------------
    # 2. Malaria percentage data
    # ---------------------------------------------------

    data = {
        "state": [
            "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa",
            "Benue", "Borno", "Cross River", "Delta", "Ebonyi", "Edo",
            "Ekiti", "Enugu", "FCT-Abuja", "Gombe", "Imo", "Jigawa",
            "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara",
            "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun",
            "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe",
            "Zamfara"
        ],
        "percent": [
            15, 11, 30, 5, 32, 17,
            18, 6, 24, 10, 26, 23,
            21, 24, 19, 18, 16, 25,
            16, 26, 29, 49, 16, 6,
            3, 15, 21, 25, 27, 19,
            21, 19, 9, 36, 18, 21,
            37
        ]
    }

    df = pd.DataFrame(data)

    # ---------------------------------------------------
    # 3. Clean names and merge
    # ---------------------------------------------------

    gdf["state_key"] = gdf[state_col].apply(clean_name)
    df["state_key"] = df["state"].apply(clean_name)

    map_df = gdf.merge(df, on="state_key", how="left")

    missing = map_df.loc[map_df["percent"].isna(), state_col].tolist()

    print("Unmatched shapefile states:")
    print(missing)

    # ---------------------------------------------------
    # 4. Create map classes
    # ---------------------------------------------------

    map_df["class"] = map_df["percent"].apply(classify_percent)

    colors = {
        "3 - 10%": "#F7E3A1",
        "11 - 20%": "#FFD36E",
        "21 - 30%": "#FF944D",
        "31 - 40%": "#FF5733",
        "41 - 49%": "#E6123A"
    }

    # ---------------------------------------------------
    # 5. Plot map
    # ---------------------------------------------------

    fig, ax = plt.subplots(figsize=(12, 10))

    for cls, colour in colors.items():
        subset = map_df[map_df["class"] == cls]

        if not subset.empty:
            subset.plot(
                ax=ax,
                color=colour,
                edgecolor="#666666",
                linewidth=0.6
            )

    unmatched_subset = map_df[map_df["class"].isna()]

    if not unmatched_subset.empty:
        unmatched_subset.plot(
            ax=ax,
            color="lightgrey",
            edgecolor="#666666",
            linewidth=0.6
        )

    # ---------------------------------------------------
    # 6. Add labels
    # ---------------------------------------------------

    label_names = {
        "Akwa Ibom": "Akwa\nIbom",
        "Cross River": "Cross\nRiver",
        "FCT-Abuja": "FCT-\nAbuja"
    }

    label_offsets = {
        "Lagos": (-0.55, -0.25),
        "Anambra": (-0.40, -0.25),
        "Delta": (-0.30, -0.35),
        "Rivers": (-0.10, -0.45),
        "Bayelsa": (-0.35, -0.45),
        "Abia": (0.35, -0.45),
        "Imo": (-0.15, -0.20),
        "FCT-Abuja": (0.05, 0.10)
    }

    label_df = map_df.dropna(subset=["percent"])

    for _, row in label_df.iterrows():
        point = row.geometry.representative_point()
        x, y = point.x, point.y

        state = row["state"]
        percent = int(row["percent"])

        label_state = label_names.get(state, state)
        label = f"{label_state}\n{percent} %"

        dx, dy = label_offsets.get(state, (0, 0))

        if dx != 0 or dy != 0:
            ax.annotate(
                label,
                xy=(x, y),
                xytext=(x + dx, y + dy),
                fontsize=8,
                ha="center",
                va="center",
                arrowprops=dict(
                    arrowstyle="-",
                    color="black",
                    linewidth=0.6
                )
            )
        else:
            ax.text(
                x,
                y,
                label,
                fontsize=8,
                ha="center",
                va="center",
                color="black"
            )

    # ---------------------------------------------------
    # 7. Legend and final styling
    # ---------------------------------------------------

    legend_handles = [
        Patch(
            facecolor=colors[k],
            edgecolor="#666666",
            label=k
        )
        for k in colors.keys()
    ]

    ax.legend(
        handles=legend_handles,
        title="",
        loc="lower right",
        frameon=False,
        fontsize=11
    )

    ax.set_axis_off()
    plt.tight_layout()

    if output_path is not None:
        FIGURES_DIR.mkdir(parents=True, exist_ok=True)
        plt.savefig(output_path, dpi=300, bbox_inches="tight")

    plt.show()

    return map_df