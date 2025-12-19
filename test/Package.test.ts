import { Tassi } from "../src/Tassi";
import { Package } from "../src/Package";
import { Requestor } from "../src/Requestor";
import { InvalidRequestError } from "../src/TassiError";

jest.mock("axios");

describe("Package", () => {
  let mockRequestor: jest.Mocked<Requestor>;

  beforeEach(() => {
    Tassi.setApiKey("test_api_key");
    Tassi.setEnvironment("sandbox");

    mockRequestor = {
      request: jest.fn(),
    } as any;

    Package.setRequestor(mockRequestor);
  });

  describe("all", () => {
    it("should list all packages", async () => {
      const mockResponse = {
        data: {
          packages: [
            {
              id: 4,
              tracking_number: "tassi_TRK_CFE667F2DB8E9578",
              status: "in_transit",
              description: "Colis test",
              weight: "5.0",
              dimensions: "10x10x10",
              declared_value: "100.0",
              currency: "USD",
            },
          ],
          meta: { current_page: 1, total_count: 1 },
        },
        options: { environment: "sandbox" },
      };

      mockRequestor.request.mockResolvedValue(mockResponse);

      const result = await Package.all();

      expect(mockRequestor.request).toHaveBeenCalledWith(
        "get",
        "/packages",
        null,
        null
      );
      expect(result.packages).toBeDefined();
      expect(result.packages.length).toBe(1);
      expect(result.packages[0].tracking_number).toBe(
        "tassi_TRK_CFE667F2DB8E9578"
      );
    });
  });

  describe("retrieve", () => {
    it("should retrieve a package by id", async () => {
      const mockResponse = {
        data: {
          package: {
            id: 4,
            tracking_number: "tassi_TRK_CFE667F2DB8E9578",
            status: "in_transit",
            description: "Colis test",
            weight: "5.0",
          },
        },
        options: { environment: "sandbox" },
      };

      mockRequestor.request.mockResolvedValue(mockResponse);

      const pkg = await Package.retrieve(4);

      expect(mockRequestor.request).toHaveBeenCalledWith(
        "get",
        "/packages/4",
        null,
        null
      );
      expect(pkg.id).toBe(4);
      expect(pkg.tracking_number).toBe("tassi_TRK_CFE667F2DB8E9578");
    });

    it("should throw error with invalid id", async () => {
      await expect(Package.retrieve(null as any)).rejects.toThrow(
        InvalidRequestError
      );
    });
  });

  describe("update", () => {
    it("should update a package", async () => {
      const mockResponse = {
        data: {
          package: {
            id: 4,
            tracking_number: "tassi_TRK_CFE667F2DB8E9578",
            description: "Nouvelle description",
            weight: "15.0",
          },
        },
        options: { environment: "sandbox" },
      };

      mockRequestor.request.mockResolvedValue(mockResponse);

      const pkg = await Package.update(4, {
        description: "Nouvelle description",
        weight: "15.0",
      });

      expect(mockRequestor.request).toHaveBeenCalledWith(
        "put",
        "/packages/4",
        { description: "Nouvelle description", weight: "15.0" },
        null
      );
      expect(pkg.description).toBe("Nouvelle description");
      expect(pkg.weight).toBe("15.0");
    });
  });
});
