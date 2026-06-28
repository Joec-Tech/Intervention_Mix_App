library(forecast)
library(tseries)
library(openxlsx)

mydata <- read.table("data/raw/kano_malaria_incidence_2020_2025.txt", skip = 1, header = FALSE)
mydata$total <- rowSums(mydata[, (ncol(mydata)-2):ncol(mydata)])
incidence_data <- mydata$total

# Create time series starting Jan 2019
malaria_ts <- ts(incidence_data, start = c(2019, 1), frequency = 12)

# Quick plot
plot(malaria_ts, type = "o", col = "blue",
     xlab = "Time", ylab = "Malaria Incidence",
     main = "Malaria Incidence in Kano State")

# Stationarity test
adf.test(incidence_data)

# Decomposition
decomposed_malaria_ts <- decompose(malaria_ts)
plot(decomposed_malaria_ts)

trend <- decomposed_malaria_ts$trend
seasonal <- decomposed_malaria_ts$seasonal
random <- decomposed_malaria_ts$random

par(mfrow = c(2, 2), mar = c(4, 4, 2, 1))
plot(malaria_ts, main = "Original Time Series", ylab = "Incidence", col = "blue")
plot(trend, main = "Trend Component", ylab = "Trend", col = "red")
plot(seasonal, main = "Seasonal Component", ylab = "Seasonality", col = "green")
plot(random, main = "Random Component", ylab = "Remainder", col = "purple")
par(mfrow = c(1, 1))

# Fit ARIMA on full observed series
fit <- arima(sqrt(malaria_ts),
             order = c(2, 0, 1),
             seasonal = list(order = c(1, 0, 0), period = 12))

Box.test(residuals(fit), lag = 24, type = "Ljung-Box")
checkresiduals(fit)
print(coef(fit))

# Forecast next 24 months
forecast_result <- predict(fit, n.ahead = 24)

# Forecast on sqrt scale
forecast_ts_sqrt <- ts(forecast_result$pred,
                       start = tsp(malaria_ts)[2] + 1/12,
                       frequency = 12)

upper_bound_sqrt <- forecast_result$pred + 1.96 * forecast_result$se
lower_bound_sqrt <- pmax(forecast_result$pred - 1.96 * forecast_result$se, 0)

upper_ts_sqrt <- ts(upper_bound_sqrt,
                    start = tsp(malaria_ts)[2] + 1/12,
                    frequency = 12)

lower_ts_sqrt <- ts(lower_bound_sqrt,
                    start = tsp(malaria_ts)[2] + 1/12,
                    frequency = 12)

# Plot on sqrt scale
ts.plot(sqrt(malaria_ts), forecast_ts_sqrt, upper_ts_sqrt, lower_ts_sqrt,
        col = c(1, 2, 4, 4),
        lty = c(1, 1, 2, 2),
        ylab = "Sqrt(Cases)", xlab = "Time")
title(main = "ARIMA Forecast with 95% Confidence Intervals")
legend("bottom", legend = c("Observed", "Forecast", "95% Confidence Interval"),
       col = c(1, 2, 4), lty = c(1, 1, 2), cex = 0.8)

# Convert back to original scale
forecasted_values <- forecast_result$pred^2
upper_bound <- upper_bound_sqrt^2
lower_bound <- lower_bound_sqrt^2

# Build export table
observed_months <- time(malaria_ts)
forecast_months <- time(forecast_ts_sqrt)
all_months <- c(observed_months, forecast_months)

observed_cases <- c(as.numeric(malaria_ts), rep(NA, 24))
forecasted_cases <- c(rep(NA, length(malaria_ts)), forecasted_values)
upper_bound_cases <- c(rep(NA, length(malaria_ts)), upper_bound)
lower_bound_cases <- c(rep(NA, length(malaria_ts)), lower_bound)

forecast_data <- data.frame(
  Month = all_months,
  Observed_Incidence = observed_cases,
  Forecasted_Value = forecasted_cases,
  Upper_Bound = upper_bound_cases,
  Lower_Bound = lower_bound_cases
)

write.xlsx(forecast_data, "Malaria_Incidence_Forecast10.xlsx", rowNames = FALSE)

