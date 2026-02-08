import pandas as pd
import os

if not os.path.exists("traffic.csv"):
    print(0)
    exit()

df = pd.read_csv("traffic.csv", names=["ds","y"])

if len(df) < 10:
    print(0)
    exit()

y = df["y"].tail(15).values

# --- Exponential Moving Average ---
alpha = 0.6
ema = y[0]

for val in y[1:]:
    ema = alpha * val + (1 - alpha) * ema

# --- Trend Velocity (VERY IMPORTANT) ---
velocity = (y[-1] - y[-5]) / 5

prediction = ema + (velocity * 3)  # predict 3 seconds ahead

print(max(0, prediction))