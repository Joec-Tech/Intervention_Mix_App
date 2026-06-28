library(readxl)
library(dplyr)
library(tidyr)
library(writexl)

data <- read_excel("data -Kano.xlsx")

# Create all months from Jan 2020 to Dec 2025
months_2020_2025 <- paste(
  rep(month.name, times = 6),
  rep(2020:2025, each = 12)
)

# Filter Cross River LGAs and clean NA
kano_2020_2025 <- data %>%
  filter(
    periodname %in% months_2020_2025,
    grepl("Local Government Area", organisationunitname, ignore.case = TRUE)
  ) %>%
  mutate(
    across(where(is.numeric), ~ replace_na(., 0))
  )

# Create incidence table
incidence_table_2020_2025 <- kano_2020_2025 %>%
  group_by(periodname) %>%
  summarise(
    PW = sum(
      `Persons with confirmed uncomplicated Malaria Preg Women (PW)` +
        `Severe Malaria cases seen Preg Women (PW)`,
      na.rm = TRUE
    ),
    
    Under_5yrs = sum(
      `Persons with confirmed uncomplicated Malaria <5yrs...4` +
        `Persons with confirmed uncomplicated Malaria <5yrs...5` +
        `Severe Malaria cases seen <5yrs...9` + 
        `Severe Malaria cases seen <5yrs...10`,
      na.rm = TRUE
    ),
    
    Above_5yrs = sum(
      `Persons with confirmed uncomplicated Malaria >=5years` +
        `Persons with confirmed uncomplicated Malaria  ≥5yrs (excl PW)` +
        `Severe Malaria cases seen >=5years`,
      na.rm = TRUE
    ),
    
    Total_incidence_cases = PW + Under_5yrs + Above_5yrs,
    .groups = "drop"
  ) %>%
  mutate(
    periodname = factor(periodname, levels = months_2020_2025)
  ) %>%
  arrange(periodname)

View(incidence_table_2020_2025)

# Export to Excel
write_xlsx(incidence_table_2020_2025, "kano_malaria_incidence_2020_2025.xlsx")
