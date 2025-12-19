import { Tassi } from "../src/Tassi";
import { Shipment } from "../src/Shipment";
import { Requestor } from "../src/Requestor";
import { ApiConnectionError } from "../src/TassiError";

jest.mock("axios");

describe("Shipment", () => {
  let mockRequestor: jest.Mocked<Requestor>;

  beforeEach(() => {
    Tassi.setApiKey("test_api_key");
    Tassi.setEnvironment("sandbox");

    mockRequestor = {
      request: jest.fn(),
    } as any;

    Shipment.setRequestor(mockRequestor);
  });

  describe("create", () => {
    it("should create a shipment and return delivery options", async () => {
      const payload = {
        marketplace_id: "1",
        customer: {
          first_name: "John",
          last_name: "Doe",
          email: "john@example.com",
          address: "123 Main St",
          city: "Cotonou",
          country_code: "BJ",
        },
        pickup_point_id: 4,
        package: {
          description: "Test package",
          weight: 5,
          dimensions: "10x10x10",
          declared_value: "100",
          currency: "XOF",
          insurance: false,
        },
      };

      const mockResponse = {
        data: {
          delivery_options: [
            {
              id: 17,
              option_type: "economy",
              estimated_days: 1,
              cost: "14.0",
              route: { id: 17, origin: "Cotonou", destination: "Porto-Novo" },
            },
            {
              id: 16,
              option_type: "express",
              estimated_days: 1,
              cost: "20.0",
              route: { id: 16 },
            },
          ],
        },
        options: { environment: "sandbox" },
      };

      mockRequestor.request.mockResolvedValue(mockResponse);

      const result = await Shipment.create(payload);

      expect(mockRequestor.request).toHaveBeenCalledWith(
        "post",
        "/shipments",
        payload,
        null
      );
      expect(result.delivery_options).toBeDefined();
      expect(result.delivery_options.length).toBe(2);
      expect(result.delivery_options[0].option_type).toBe("economy");
      expect(result.delivery_options[0].route.id).toBe(17);
    });

    it("should throw error with invalid payload", async () => {
      mockRequestor.request.mockRejectedValue(
        new ApiConnectionError("Request error: Missing required fields", 400)
      );

      await expect(Shipment.create({ marketplace_id: "1" })).rejects.toThrow(
        ApiConnectionError
      );
    });
  });

  describe("confirm", () => {
    it("should confirm a shipment with route_id", async () => {
      const mockResponse = {
        data: {
          movement: {
            id: 26,
            action: "debit",
            description: "Shipment cost for route ID 17",
            amount: "14.0",
            wallet_id: 7,
            created_at: "2025-12-19T15:50:50.413Z",
          },
          message: "shipment confirmed successfully",
        },
        options: { environment: "sandbox" },
      };

      mockRequestor.request.mockResolvedValue(mockResponse);

      const result = await Shipment.confirm(17);

      expect(mockRequestor.request).toHaveBeenCalledWith(
        "post",
        "/shipments/confirm",
        { route_id: 17 },
        null
      );
      expect(result.message).toBe("shipment confirmed successfully");
      expect(result.movement.id).toBe(26);
      expect(result.movement.action).toBe("debit");
      expect(result.movement.amount).toBe("14.0");
    });

    it("should throw error with invalid route_id", async () => {
      mockRequestor.request.mockRejectedValue(
        new ApiConnectionError("Request error: Route not found", 404)
      );

      await expect(Shipment.confirm(99999)).rejects.toThrow(ApiConnectionError);
    });
  });
});
