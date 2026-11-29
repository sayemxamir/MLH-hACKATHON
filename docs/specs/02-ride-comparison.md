# Feature Spec: 02 - Ride Comparison

## 1. Goal
Compare simulated inDrive, Yango, and Bykea options with true sorting (Cheapest, Fastest, Best balance), route-aware estimates, validation, and budget integration.

## 2. Acceptance Criteria
- [x] Pickup & Destination validation rejects empty or identical endpoints with inline errors.
- [x] Cheapest, Fastest, and Best balance sort the rendered list in the chosen order.
- [x] Recommended option is visually highlighted and can be selected into Smart Budget.
- [x] Details modal displays route breakdown and valid official provider links without `alert()`.
