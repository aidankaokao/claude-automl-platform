"""
Generate test CSV datasets for the AutoML Platform.

Usage:
    python generate_test_data.py

Outputs:
    test_data/churn_classification.csv   - Binary classification (customer churn)
    test_data/housing_regression.csv     - Regression (house price prediction)
"""

import random
import math
import csv
import os

random.seed(42)
os.makedirs("test_data", exist_ok=True)


# ─────────────────────────────────────────────
# 1. Customer Churn — Binary Classification
#    Features: tenure, monthly_charges, total_charges, num_products,
#              support_calls, contract_type, payment_method,
#              internet_service, has_phone_service, has_streaming
#    Target:   churned (0 / 1)
# ─────────────────────────────────────────────

def _randn(mu=0.0, sigma=1.0):
    # Box-Muller transform (no numpy needed)
    u1, u2 = random.random(), random.random()
    z = math.sqrt(-2 * math.log(u1 + 1e-12)) * math.cos(2 * math.pi * u2)
    return mu + sigma * z


def generate_churn(n=600):
    contract_types = ["Month-to-month", "One year", "Two year"]
    payment_methods = ["Electronic check", "Mailed check", "Bank transfer", "Credit card"]
    internet_services = ["DSL", "Fiber optic", "No"]

    rows = []
    for i in range(n):
        # Basic attributes
        contract = random.choices(contract_types, weights=[50, 30, 20])[0]
        internet = random.choices(internet_services, weights=[40, 40, 20])[0]
        payment = random.choice(payment_methods)

        # Numeric features
        tenure = max(1, int(_randn(32, 20)))
        monthly_charges = round(max(18, _randn(65, 25)), 2)
        num_products = random.randint(1, 5)
        support_calls = max(0, int(_randn(2.5, 2)))
        has_phone = random.choice(["Yes", "No"])
        has_streaming = "Yes" if internet != "No" and random.random() > 0.45 else "No"

        # Derived
        total_charges = round(tenure * monthly_charges * random.uniform(0.95, 1.05), 2)

        # Churn probability (higher for month-to-month, high charges, many support calls)
        logit = (
            -1.5
            + (1.5 if contract == "Month-to-month" else -0.5 if contract == "Two year" else 0)
            + 0.03 * (monthly_charges - 65)
            + 0.15 * support_calls
            - 0.04 * tenure
            + (0.4 if internet == "Fiber optic" else 0)
            + _randn(0, 0.5)
        )
        prob_churn = 1 / (1 + math.exp(-logit))
        churned = 1 if random.random() < prob_churn else 0

        # Introduce ~5% missing values on total_charges and support_calls
        if random.random() < 0.05:
            total_charges = ""
        if random.random() < 0.04:
            support_calls = ""

        rows.append({
            "customer_id": f"C{10000 + i}",
            "tenure_months": tenure,
            "monthly_charges": monthly_charges,
            "total_charges": total_charges,
            "num_products": num_products,
            "support_calls": support_calls,
            "contract_type": contract,
            "payment_method": payment,
            "internet_service": internet,
            "has_phone_service": has_phone,
            "has_streaming": has_streaming,
            "churned": churned,
        })

    return rows


churn_rows = generate_churn(600)
churn_path = "test_data/churn_classification.csv"
with open(churn_path, "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=churn_rows[0].keys())
    writer.writeheader()
    writer.writerows(churn_rows)

churn_pos = sum(r["churned"] for r in churn_rows)
print(f"[✓] {churn_path}")
print(f"    600 rows  |  churned: {churn_pos} ({churn_pos/6:.1f}%)  |  not churned: {600-churn_pos}")
print(f"    Columns: {', '.join(churn_rows[0].keys())}")
print()


# ─────────────────────────────────────────────
# 2. Housing Price — Regression
#    Features: area_sqft, num_rooms, num_bathrooms, age_years,
#              distance_to_center_km, has_garage, has_garden,
#              floor, building_type, neighborhood_score
#    Target:   price_usd
# ─────────────────────────────────────────────

def generate_housing(n=500):
    building_types = ["Apartment", "House", "Townhouse", "Condo"]
    rows = []

    for i in range(n):
        area = max(30, int(_randn(110, 45)))
        num_rooms = max(1, min(8, round(area / 28 + _randn(0, 0.8))))
        num_bathrooms = max(1, min(num_rooms, round(num_rooms * 0.6 + _randn(0, 0.4))))
        age = max(0, int(_randn(18, 12)))
        distance = round(max(0.5, _randn(8, 5)), 1)
        has_garage = 1 if random.random() > 0.45 else 0
        has_garden = 1 if random.random() > 0.5 else 0
        floor = max(0, int(_randn(3, 3)))
        building_type = random.choices(building_types, weights=[45, 30, 15, 10])[0]
        neighborhood_score = round(max(1, min(10, _randn(6, 2))), 1)

        # Price model
        base_price = (
            area * 2800
            + num_rooms * 15000
            + num_bathrooms * 8000
            - age * 1200
            - distance * 3500
            + has_garage * 22000
            + has_garden * 18000
            + neighborhood_score * 12000
            + (20000 if building_type == "House" else 0)
            + _randn(0, 18000)
        )
        price = max(50000, round(base_price / 1000) * 1000)

        rows.append({
            "area_sqft": area,
            "num_rooms": num_rooms,
            "num_bathrooms": num_bathrooms,
            "age_years": age,
            "distance_to_center_km": distance,
            "has_garage": has_garage,
            "has_garden": has_garden,
            "floor": floor,
            "building_type": building_type,
            "neighborhood_score": neighborhood_score,
            "price_usd": price,
        })

    return rows


housing_rows = generate_housing(500)
housing_path = "test_data/housing_regression.csv"
with open(housing_path, "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=housing_rows[0].keys())
    writer.writeheader()
    writer.writerows(housing_rows)

prices = [r["price_usd"] for r in housing_rows]
print(f"[✓] {housing_path}")
print(f"    500 rows  |  price range: ${min(prices):,} ~ ${max(prices):,}")
print(f"    avg price: ${int(sum(prices)/len(prices)):,}")
print(f"    Columns: {', '.join(housing_rows[0].keys())}")
print()
print("Done! Upload these files to the AutoML Platform to start testing.")
