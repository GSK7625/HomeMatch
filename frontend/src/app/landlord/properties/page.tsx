"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { useAuth } from "@/features/auth/AuthContext";
import { propertiesApi, catalogsApi, getStoredToken } from "@/lib/api-client";
import {
  PropertyDto,
  RoomDto,
  ProvinceDto,
  WardDto,
  AmenityDto,
} from "@/types";
import { useToast } from "@/components/Toast";
import { Modal } from "@/components/Modal";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Select } from "@/components/Select";
import { EmptyState, Skeleton } from "@/components/FeedbackStates";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/Table";
import { SearchableSelect } from "@/components/SearchableSelect";
import { AddressAutocompleteInput } from "@/components/AddressAutocompleteInput";

const MapLocationPickerModal = dynamic(
  () => import("@/components/MapLocationPickerModal").then((mod) => mod.MapLocationPickerModal),
  { ssr: false }
);

const MapLocationViewer = dynamic(
  () => import("@/components/MapLocationViewer").then((mod) => mod.MapLocationViewer),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[260px] w-full rounded-2xl" />,
  }
);
import {
  Home,
  Plus,
  Edit2,
  Trash2,
  MapPin,
  Building2,
  Layers,
  Sparkles,
  RefreshCw,
  SlidersHorizontal,
  Check,
  Compass,
} from "lucide-react";
import { cn, formatAmenityName } from "@/lib/utils";

const PROPERTY_TYPES = [
  { value: "BOARDING_HOUSE", label: "Dãy nhà trọ / Khu phòng trọ" },
  { value: "APARTMENT", label: "Chung cư mini" },
  { value: "SERVICED_APARTMENT", label: "Căn hộ dịch vụ" },
  { value: "HOMESTAY", label: "Homestay / Nhà nguyên căn" },
];

const ROOM_TYPES = [
  { value: "SINGLE", label: "Phòng đơn khép kín" },
  { value: "STUDIO", label: "Studio" },
  { value: "1B1B", label: "1 Phòng ngủ + 1 Khách" },
  { value: "2B1B", label: "2 Phòng ngủ" },
  { value: "DORMITORY", label: "Ký túc xá / Ở ghép" },
];

function LandlordPropertiesPageContent() {
  const { user, role } = useAuth();
  const { showToast } = useToast();

  // Backend state
  const [properties, setProperties] = useState<PropertyDto[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState<number | null>(null);
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [amenities, setAmenities] = useState<AmenityDto[]>([]);
  const [roomTypes, setRoomTypes] = useState<{ value: string; label: string }[]>(ROOM_TYPES);
  const [provinces, setProvinces] = useState<ProvinceDto[]>([]);
  const [wards, setWards] = useState<WardDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [isBackendConnected, setIsBackendConnected] = useState(false);

  // Properties & Rooms state

  // Modals
  const [isCreatePropOpen, setIsCreatePropOpen] = useState(false);
  const [isEditPropOpen, setIsEditPropOpen] = useState(false);
  const [isCreateRoomOpen, setIsCreateRoomOpen] = useState(false);
  const [isEditRoomOpen, setIsEditRoomOpen] = useState(false);
  const [isPickerOpenForCreate, setIsPickerOpenForCreate] = useState(false);
  const [isPickerOpenForEdit, setIsPickerOpenForEdit] = useState(false);
  const [isShowPropertyMap, setIsShowPropertyMap] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "property" | "room";
    id: number;
    propertyId: number;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Form: Create Property
  const [newPropName, setNewPropName] = useState("");
  const [newPropType, setNewPropType] = useState("BOARDING_HOUSE");
  const [newPropProvince, setNewPropProvince] = useState("01"); // Hà Nội
  const [newPropWard, setNewPropWard] = useState("");
  const [newPropAddress, setNewPropAddress] = useState("");
  const [newPropLat, setNewPropLat] = useState<number | null>(null);
  const [newPropLng, setNewPropLng] = useState<number | null>(null);
  const [savingProp, setSavingProp] = useState(false);
  const [newLocationConfirmed, setNewLocationConfirmed] = useState(false);
  const newWardRequest = useRef(0);
  const pendingNewWard = useRef<string | null>(null);

  // Form: Edit Property
  const [editPropName, setEditPropName] = useState("");
  const [editPropType, setEditPropType] = useState("BOARDING_HOUSE");
  const [editPropProvince, setEditPropProvince] = useState("01");
  const [editPropWards, setEditPropWards] = useState<WardDto[]>([]);
  const [editPropWard, setEditPropWard] = useState("");
  const [editPropAddress, setEditPropAddress] = useState("");
  const [editPropLat, setEditPropLat] = useState<number | null>(null);
  const [editPropLng, setEditPropLng] = useState<number | null>(null);
  const [updatingProp, setUpdatingProp] = useState(false);
  const [editLocationConfirmed, setEditLocationConfirmed] = useState(false);
  const editWardRequest = useRef(0);
  const pendingEditWard = useRef<string | null>(null);

  // Form: Create Room
  const [newRoomNumber, setNewRoomNumber] = useState("");
  const [newRoomFloor, setNewRoomFloor] = useState(1);
  const [newRoomArea, setNewRoomArea] = useState(25);
  const [newRoomType, setNewRoomType] = useState("STUDIO");
  const [newRoomMaxOccupants, setNewRoomMaxOccupants] = useState(2);
  const [newRoomAvailableFrom, setNewRoomAvailableFrom] = useState(
    () => new Date().toISOString().split("T")[0]
  );
  const [newRoomAmenities, setNewRoomAmenities] = useState<number[]>([]);
  const [savingRoom, setSavingRoom] = useState(false);

  // Form: Edit Room
  const [editingRoomId, setEditingRoomId] = useState<number | null>(null);
  const [editRoomNumber, setEditRoomNumber] = useState("");
  const [editRoomFloor, setEditRoomFloor] = useState(1);
  const [editRoomArea, setEditRoomArea] = useState(25);
  const [editRoomType, setEditRoomType] = useState("STUDIO");
  const [editRoomMaxOccupants, setEditRoomMaxOccupants] = useState(2);
  const [editRoomAvailableFrom, setEditRoomAvailableFrom] = useState("");
  const [editRoomAmenities, setEditRoomAmenities] = useState<number[]>([]);
  const [updatingRoom, setUpdatingRoom] = useState(false);

  // Load catalogs (Provinces & Amenities)
  const [loadingCatalogs, setLoadingCatalogs] = useState(false);
  const [loadingWards, setLoadingWards] = useState(false);
  const [loadingEditWards, setLoadingEditWards] = useState(false);

  const loadCatalogs = useCallback(async () => {
    setLoadingCatalogs(true);
    try {
      const [provRes, amenRes, rtRes] = await Promise.all([
        catalogsApi.getProvinces(),
        catalogsApi.getAmenities(),
        catalogsApi.getRoomTypes(),
      ]);
      if (provRes.isSuccess && provRes.data && provRes.data.length > 0) {
        setProvinces(provRes.data);
      }
      if (amenRes.isSuccess && amenRes.data && amenRes.data.length > 0) {
        setAmenities(amenRes.data);
      }
      if (rtRes.isSuccess && rtRes.data && rtRes.data.length > 0) {
        setRoomTypes(rtRes.data.map((rt) => ({ value: rt.code, label: rt.name })));
      }
    } catch (err) {
      console.warn("Could not load catalogs from backend", err);
    } finally {
      setLoadingCatalogs(false);
    }
  }, []);

  useEffect(() => {
    loadCatalogs();
  }, [loadCatalogs]);

  // Load wards for Create Property Form
  const loadWardsForProvince = useCallback(async (provinceCode: string, targetWardCode?: string) => {
    const revision = ++newWardRequest.current;
    if (targetWardCode !== undefined) {
      pendingNewWard.current = targetWardCode;
    }
    if (!provinceCode) {
      setWards([]);
      setNewPropWard("");
      setLoadingWards(false);
      return;
    }
    setLoadingWards(true);
    try {
      const wardRes = await catalogsApi.getWards(provinceCode);
      if (revision !== newWardRequest.current) return;
      if (wardRes.isSuccess && wardRes.data && wardRes.data.length > 0) {
        const wardList = wardRes.data;
        setWards(wardList);
        const targetWard = pendingNewWard.current;
        pendingNewWard.current = null;
        setNewPropWard((prev) => {
          const wardToSet = targetWard !== null ? targetWard : prev;
          const exists = wardList.some((w) => w.code === wardToSet);
          return exists ? wardToSet : "";
        });
        return;
      }
    } catch (err) {
      console.warn("Could not load wards from backend", err);
    } finally {
      if (revision === newWardRequest.current) setLoadingWards(false);
    }

    if (revision === newWardRequest.current) {
      setWards([]);
      setNewPropWard("");
    }
  }, []);

  useEffect(() => {
    loadWardsForProvince(newPropProvince);
  }, [newPropProvince, loadWardsForProvince]);

  // Load wards for Edit Property Form
  const loadEditWardsForProvince = useCallback(async (provinceCode: string, targetWardCode?: string) => {
    const revision = ++editWardRequest.current;
    if (targetWardCode !== undefined) {
      pendingEditWard.current = targetWardCode;
    }
    if (!provinceCode) {
      setEditPropWards([]);
      setEditPropWard("");
      setLoadingEditWards(false);
      return;
    }
    setLoadingEditWards(true);
    try {
      const wardRes = await catalogsApi.getWards(provinceCode);
      if (revision !== editWardRequest.current) return;
      if (wardRes.isSuccess && wardRes.data && wardRes.data.length > 0) {
        const wardList = wardRes.data;
        setEditPropWards(wardList);
        const targetWard = pendingEditWard.current;
        pendingEditWard.current = null;
        setEditPropWard((prev) => {
          const wardToSet = targetWard !== null ? targetWard : prev;
          const exists = wardList.some((w) => w.code === wardToSet);
          return exists ? wardToSet : "";
        });
        return;
      }
    } catch (err) {
      console.warn("Could not load edit wards from backend", err);
    } finally {
      if (revision === editWardRequest.current) setLoadingEditWards(false);
    }

    if (revision === editWardRequest.current) {
      setEditPropWards([]);
      setEditPropWard("");
    }
  }, []);

  useEffect(() => {
    if (isEditPropOpen) {
      loadEditWardsForProvince(editPropProvince);
    }
  }, [editPropProvince, isEditPropOpen, loadEditWardsForProvince]);

  // Load Properties from backend
  const loadProperties = useCallback(async () => {
    setLoading(true);
    const token = getStoredToken();
    if (!token) {
      setProperties([]);
      setRooms([]);
      setIsBackendConnected(false);
      setLoading(false);
      return;
    }

    try {
      const res = await propertiesApi.getMyProperties();
      if (res.isSuccess && res.data) {
        setProperties(res.data);
        setIsBackendConnected(true);
        if (res.data.length > 0) {
          setSelectedPropertyId((prev) => (prev && res.data!.some((p) => p.id === prev) ? prev : res.data![0].id));
        } else {
          setSelectedPropertyId(null);
          setRooms([]);
        }
      } else {
        setProperties([]);
        setSelectedPropertyId(null);
        setRooms([]);
      }
    } catch {
      setProperties([]);
      setSelectedPropertyId(null);
      setRooms([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load rooms for selected property
  const loadRooms = useCallback(async (propertyId: number) => {
    setLoading(true);
    try {
      const res = await propertiesApi.getRooms(propertyId);
      if (res.isSuccess && res.data) {
        setRooms(res.data);
      } else {
        setRooms([]);
      }
    } catch {
      setRooms([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  useEffect(() => {
    if (selectedPropertyId) {
      loadRooms(selectedPropertyId);
    }
  }, [selectedPropertyId, loadRooms]);

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const res = deleteTarget.kind === "property"
        ? await propertiesApi.deleteProperty(deleteTarget.id)
        : await propertiesApi.deleteRoom(deleteTarget.propertyId, deleteTarget.id);
      if (!res.isSuccess) {
        showToast(res.error?.message || "Không thể xóa. Vui lòng thử lại.", "error");
        return;
      }
      showToast(`Đã xóa ${deleteTarget.name}.`, "success");
      setDeleteTarget(null);
      if (deleteTarget.kind === "property") {
        setRooms([]);
        setIsShowPropertyMap(false);
        await loadProperties();
      } else {
        await loadRooms(deleteTarget.propertyId);
      }
    } catch {
      showToast("Không thể kết nối máy chủ. Vui lòng thử lại.", "error");
    } finally {
      setDeleting(false);
    }
  };

  if (!user || role === "Tenant") {
    return (
      <div className="max-w-md mx-auto px-4 py-20">
        <EmptyState
          icon={<Home className="w-6 h-6 text-primary-600" aria-hidden="true" />}
          title="Quản Lý Căn & Phòng Cho Thuê"
          description="Vui lòng đăng nhập với tài khoản Chủ nhà (Landlord) để quản lý danh sách phòng và trạng thái cho thuê."
          action={
            <Link
              href="/auth/login?redirect=/landlord/properties"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 text-white font-bold text-xs hover:bg-primary-700 shadow-card transition-all"
            >
              <span>Đăng nhập tài khoản Chủ nhà</span>
            </Link>
          }
        />
      </div>
    );
  }

  // Handle Create Property
  const handleCreateProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPropName.trim() || !newPropAddress.trim()) {
      showToast("Vui lòng điền đầy đủ tên và địa chỉ tòa nhà!", "error");
      return;
    }
    const finalWard = newPropWard;
    if (!finalWard) {
      showToast("Vui lòng chọn Phường / Xã!", "error");
      return;
    }
    if (!newLocationConfirmed || newPropLat == null || newPropLng == null) {
      showToast("Vui lòng mở bản đồ và xác nhận vị trí của địa chỉ hiện tại.", "error");
      return;
    }
    setSavingProp(true);
    try {
      const res = await propertiesApi.createProperty({
        name: newPropName.trim(),
        propertyType: newPropType,
        provinceCode: newPropProvince,
        wardCode: finalWard,
        addressDetail: newPropAddress.trim(),
        latitude: newPropLat,
        longitude: newPropLng,
      });

      if (res.isSuccess && res.data) {
        const createdProperty = res.data;
        showToast("Tạo mới bất động sản thành công!", "success");
        setIsCreatePropOpen(false);
        setNewPropName("");
        setNewPropAddress("");
        setNewPropLat(null);
        setNewPropLng(null);
        setNewLocationConfirmed(false);
        setIsBackendConnected(true);
        setProperties((prev) => [
          createdProperty,
          ...prev.filter((p) => p.id !== createdProperty.id),
        ]);
        setSelectedPropertyId(createdProperty.id);
        setRooms([]);
        await loadProperties();
        setSelectedPropertyId(createdProperty.id);
      } else {
        const detailMsg = res.error?.details
          ?.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message))
          .join(", ");
        showToast(
          detailMsg
            ? `${res.error?.message || "Tạo bất động sản thất bại"} (${detailMsg})`
            : res.error?.message || "Tạo bất động sản thất bại",
          "error"
        );
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setSavingProp(false);
    }
  };


  // Open Edit Property Modal
  const handleOpenEditProperty = async (prop: PropertyDto) => {
    setEditLocationConfirmed(prop.latitude != null && prop.longitude != null);
    setEditPropName(prop.name);
    setEditPropType(prop.propertyType || "BOARDING_HOUSE");
    setEditPropProvince(prop.provinceCode || "01");
    setEditPropWard(prop.wardCode || "");
    setEditPropAddress(prop.addressDetail || "");
    setEditPropLat(prop.latitude ?? null);
    setEditPropLng(prop.longitude ?? null);
    setIsEditPropOpen(true);
    try {
      const res = await propertiesApi.getPropertyById(prop.id);
      if (res.isSuccess && res.data) {
        setEditPropName(res.data.name);
        setEditPropType(res.data.propertyType);
        setEditPropProvince(res.data.provinceCode);
        setEditPropWard(res.data.wardCode);
        setEditPropAddress(res.data.addressDetail);
        setEditPropLat(res.data.latitude ?? null);
        setEditPropLng(res.data.longitude ?? null);
        setEditLocationConfirmed(res.data.latitude != null && res.data.longitude != null);
      }
    } catch {
      // fallback to local prop
    }
  };

  // Handle Update Property (PATCH /api/v1/properties/{id})
  const handleUpdateProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPropertyId) return;
    if (!editPropName.trim() || !editPropAddress.trim()) {
      showToast("Vui lòng nhập đầy đủ tên và địa chỉ tòa nhà!", "error");
      return;
    }
    if (!editPropWard || !editLocationConfirmed || editPropLat == null || editPropLng == null) {
      showToast("Vui lòng chọn phường/xã và xác nhận lại vị trí trên bản đồ.", "error");
      return;
    }
    setUpdatingProp(true);
    try {
      const res = await propertiesApi.updateProperty(selectedPropertyId, {
        name: editPropName.trim(),
        propertyType: editPropType,
        provinceCode: editPropProvince,
        wardCode: editPropWard,
        addressDetail: editPropAddress.trim(),
        latitude: editPropLat,
        longitude: editPropLng,
      });
      if (res.isSuccess && res.data) {
        showToast("Đã cập nhật thông tin tòa nhà thành công!", "success");
        setIsEditPropOpen(false);
        await loadProperties();
      } else {
        showToast(res.error?.message || "Cập nhật tòa nhà thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setUpdatingProp(false);
    }
  };

  // Handle Create Room
  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPropertyId) {
      showToast("Vui lòng chọn bất động sản trước khi tạo phòng!", "error");
      return;
    }
    if (!newRoomNumber.trim()) {
      showToast("Vui lòng nhập số hiệu phòng (ví dụ: P.201)!", "error");
      return;
    }
    setSavingRoom(true);
    try {
      const res = await propertiesApi.createRoom(selectedPropertyId, {
        roomNumber: newRoomNumber.trim(),
        floor: Number(newRoomFloor),
        areaSqm: Number(newRoomArea),
        roomType: newRoomType,
        maxOccupants: Number(newRoomMaxOccupants),
        availableFrom: newRoomAvailableFrom || null,
        amenityIds: newRoomAmenities,
      });

      if (res.isSuccess && res.data) {
        showToast(`Tạo phòng ${newRoomNumber} thành công!`, "success");
        setIsCreateRoomOpen(false);
        setNewRoomNumber("");
        setNewRoomAmenities([]);
        loadRooms(selectedPropertyId);
      } else {
        showToast(res.error?.message || "Tạo phòng thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setSavingRoom(false);
    }
  };

  // Open Edit Room Modal (GET /api/v1/properties/{propertyId}/rooms/{roomId})
  const handleOpenEditRoom = async (room: RoomDto) => {
    if (!selectedPropertyId) return;
    setEditingRoomId(room.id);
    setEditRoomNumber(room.roomNumber);
    setEditRoomFloor(room.floor);
    setEditRoomArea(room.areaSqm);
    setEditRoomType(room.roomType);
    setEditRoomMaxOccupants(room.maxOccupants);
    setEditRoomAvailableFrom(
      room.availableFrom ? room.availableFrom.split("T")[0] : new Date().toISOString().split("T")[0]
    );
    setEditRoomAmenities(room.amenityIds || []);
    setIsEditRoomOpen(true);

    try {
      const res = await propertiesApi.getRoomById(selectedPropertyId, room.id);
      if (res.isSuccess && res.data) {
        setEditRoomNumber(res.data.roomNumber);
        setEditRoomFloor(res.data.floor);
        setEditRoomArea(res.data.areaSqm);
        setEditRoomType(res.data.roomType);
        setEditRoomMaxOccupants(res.data.maxOccupants);
        setEditRoomAvailableFrom(
          res.data.availableFrom
            ? res.data.availableFrom.split("T")[0]
            : new Date().toISOString().split("T")[0]
        );
        setEditRoomAmenities(res.data.amenityIds || []);
      }
    } catch {
      // use local room state
    }
  };

  // Handle Update Room (PATCH /api/v1/properties/{propertyId}/rooms/{roomId})
  const handleUpdateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPropertyId || !editingRoomId) return;
    if (!editRoomNumber.trim()) {
      showToast("Vui lòng nhập số hiệu phòng!", "error");
      return;
    }
    setUpdatingRoom(true);
    try {
      const res = await propertiesApi.updateRoom(selectedPropertyId, editingRoomId, {
        roomNumber: editRoomNumber.trim(),
        floor: Number(editRoomFloor),
        areaSqm: Number(editRoomArea),
        roomType: editRoomType,
        maxOccupants: Number(editRoomMaxOccupants),
        availableFrom: editRoomAvailableFrom || null,
        amenityIds: editRoomAmenities,
      });
      if (res.isSuccess && res.data) {
        showToast(`Đã cập nhật thông tin phòng ${editRoomNumber} thành công!`, "success");
        setIsEditRoomOpen(false);
        setEditingRoomId(null);
        loadRooms(selectedPropertyId);
      } else {
        showToast(res.error?.message || "Cập nhật phòng thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setUpdatingRoom(false);
    }
  };

  const toggleAmenitySelection = (id: number, isEdit = false) => {
    if (isEdit) {
      setEditRoomAmenities((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
    } else {
      setNewRoomAmenities((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
    }
  };

  // Handle Update Room Status on Backend
  const handleUpdateStatus = async (roomId: number, newStatus: "AVAILABLE" | "RENTED" | "SUSPENDED") => {
    if (!selectedPropertyId) return;
    try {
      const res = await propertiesApi.setRoomStatus(selectedPropertyId, roomId, newStatus);
      if (res.isSuccess) {
        showToast("Đã cập nhật trạng thái phòng thành công!", "success");
        loadRooms(selectedPropertyId);
      } else {
        showToast(res.error?.message || "Không thể cập nhật trạng thái", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
  };


  const selectedProperty = properties.find((p) => p.id === selectedPropertyId);

  const availableProvinces = provinces;
  const availableWards = wards;
  const availableEditWards = editPropWards;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 text-primary-700 text-xs font-bold uppercase tracking-wider mb-1">
            <Building2 className="w-4 h-4" />
            <span>Quản Lý Bất Động Sản &amp; Phòng Cho Thuê</span>
          </div>
          <h1 className="font-heading text-2xl font-black text-ink-primary tracking-tight">
            Danh Sách Tòa Nhà &amp; Phòng Trọ
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Quản lý cấu trúc tòa nhà, phân chia phòng, thiết lập biểu giá và liên kết tin đăng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsCreatePropOpen(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Thêm Tòa Nhà / Dãy Trọ
          </Button>

          {selectedPropertyId && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsCreateRoomOpen(true)}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Thêm Phòng Mới
            </Button>
          )}

          <Link
            href="/landlord/listings"
            className="h-9 px-3 rounded-lg bg-primary-50 hover:bg-primary-100 border border-primary-100 text-primary-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            <span>Tạo tin đăng phòng</span>
          </Link>
        </div>
      </div>

      {/* Properties Selector & Summary */}
      {properties.length > 0 && (
        <div className="bg-surface rounded-2xl border border-stone-200 p-4 shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <Select
                label="Đang xem bất động sản"
                containerClassName="max-w-sm sm:max-w-md"
                value={selectedPropertyId || ""}
                onChange={(e) => setSelectedPropertyId(Number(e.target.value))}
                className="truncate"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.addressDetail})
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {selectedProperty && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-xs text-ink-muted flex-wrap">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-ink-muted" />
                  {selectedProperty.addressDetail}
                  {selectedProperty.latitude != null && selectedProperty.longitude != null ? (
                    <button
                      type="button"
                      onClick={() => setIsShowPropertyMap((prev) => !prev)}
                      className="text-xs text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-md font-semibold ml-1 inline-flex items-center gap-1 transition-colors border border-emerald-200 cursor-pointer"
                      title="Bấm để xem/ẩn bản đồ vị trí"
                    >
                      <Compass className="w-3 h-3 text-emerald-600" />
                      <span>GPS: {selectedProperty.latitude.toFixed(4)}, {selectedProperty.longitude.toFixed(4)} ({isShowPropertyMap ? "Ẩn bản đồ" : "Xem bản đồ"})</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenEditProperty(selectedProperty)}
                      className="text-xs text-amber-800 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded-md font-semibold ml-1 inline-flex items-center gap-1 transition-colors border border-amber-200 cursor-pointer"
                      title="Tòa nhà này chưa có tọa độ GPS, bấm để ghim vị trí"
                    >
                      <Compass className="w-3 h-3 text-amber-600" />
                      <span>Chưa có GPS (Bấm ghim ngay)</span>
                    </button>
                  )}
                </span>
                <span>•</span>
                <span className="font-bold text-ink-secondary">
                  {rooms.length} phòng trực thuộc
                </span>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => handleOpenEditProperty(selectedProperty)}
                  className="text-ink-secondary hover:text-primary-700 font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Sửa tòa nhà</span>
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ kind: "property", id: selectedProperty.id, propertyId: selectedProperty.id, name: selectedProperty.name })}
                  disabled={deleting || loading}
                  className="text-rose-700 hover:text-rose-800 font-bold flex items-center gap-1 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa tòa nhà</span>
                </button>
                <span>•</span>
                <Link
                  href={`/landlord/utilities?propertyId=${selectedProperty.id}`}
                  className="text-primary-700 font-bold hover:underline flex items-center gap-1"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Cấu hình biểu phí điện nước</span>
                </Link>
              </div>

              {/* Collapsible Property Map Viewer */}
              {isShowPropertyMap && selectedProperty.latitude != null && selectedProperty.longitude != null && (
                <div className="p-3 bg-subtle border border-stone-200 rounded-2xl">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-ink-primary flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-primary-600" />
                      <span>Vị trí ghim tòa nhà {selectedProperty.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsShowPropertyMap(false)}
                      className="text-xs text-ink-muted hover:text-ink-primary cursor-pointer"
                    >
                      Đóng bản đồ
                    </button>
                  </div>
                  <MapLocationViewer
                    latitude={selectedProperty.latitude}
                    longitude={selectedProperty.longitude}
                    title={selectedProperty.name}
                    address={selectedProperty.addressDetail}
                    height={260}
                    heightClassName="h-[260px]"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Backend Rooms Table */}
      {isBackendConnected && selectedPropertyId ? (
        <div className="bg-surface rounded-2xl border border-stone-200 shadow-card overflow-hidden">
          <div className="p-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading font-black text-ink-primary text-sm flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary-600 shrink-0" />
              <span>Danh Sách Phòng Tại {selectedProperty?.name}</span>
            </h3>
          </div>

          {/* Mobile & Tablet Card View (< lg) */}
          <div className="lg:hidden divide-y divide-stone-100">
            {rooms.length === 0 ? (
              <div className="p-6 text-center text-xs text-ink-muted">
                Chưa có phòng nào trong bất động sản này. Bấm &quot;Thêm Phòng Mới&quot; để bắt đầu!
              </div>
            ) : (
              rooms.map((room) => {
                const roomTypeLabel =
                  roomTypes.find((t) => t.value === room.roomType)?.label || room.roomType;
                const roomAmenityNames = (room.amenityIds || [])
                  .map((id) => amenities.find((a) => a.id === id)?.name)
                  .filter(Boolean) as string[];
                return (
                  <div key={room.id} className="p-4 space-y-3 text-xs bg-surface">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-ink-primary text-sm">Phòng {room.roomNumber}</div>
                        <div className="text-xs text-ink-muted">
                          Tầng {room.floor} • Mã #{room.id} • {room.maxOccupants} người
                        </div>
                      </div>
                      <Select
                        aria-label={`Trạng thái phòng ${room.roomNumber}`}
                        value={room.status}
                        onChange={(e) =>
                          handleUpdateStatus(
                            room.id,
                            e.target.value as "AVAILABLE" | "RENTED" | "SUSPENDED"
                          )
                        }
                        containerClassName="shrink-0"
                        className={cn(
                          "h-8 sm:h-8 text-xs sm:text-xs font-bold rounded-lg pr-8",
                          room.status === "AVAILABLE" &&
                            "bg-emerald-50 text-emerald-700 border-emerald-300",
                          room.status === "RENTED" &&
                            "bg-subtle text-ink-secondary border-stone-300",
                          room.status === "SUSPENDED" &&
                            "bg-rose-50 text-rose-700 border-rose-300"
                        )}
                      >
                        <option value="AVAILABLE">Còn trống</option>
                        <option value="RENTED">Đã thuê</option>
                        <option value="SUSPENDED">Tạm ngừng</option>
                      </Select>
                    </div>

                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-subtle border border-stone-200">
                      <div>
                        <span className="text-xs uppercase font-bold text-ink-muted block">Loại &amp; Diện tích</span>
                        <span className="font-bold text-ink-primary">{roomTypeLabel} · {room.areaSqm} m²</span>
                      </div>
                      <div>
                        <span className="text-xs uppercase font-bold text-ink-muted block">Trống từ</span>
                        <span className="font-bold text-primary-700">
                          {room.availableFrom
                            ? new Date(room.availableFrom).toLocaleDateString("vi-VN")
                            : "Sẵn sàng"}
                        </span>
                      </div>
                    </div>

                    {roomAmenityNames.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {roomAmenityNames.slice(0, 4).map((name) => (
                          <span
                            key={name}
                            className="px-1.5 py-0.5 rounded bg-subtle text-ink-secondary text-xs font-semibold"
                          >
                            {name}
                          </span>
                        ))}
                        {roomAmenityNames.length > 4 && (
                          <Badge variant="primary">+{roomAmenityNames.length - 4}</Badge>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleOpenEditRoom(room)}
                        leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                        className="flex-1"
                      >
                        Sửa
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleteTarget({ kind: "room", id: room.id, propertyId: selectedPropertyId, name: `phòng ${room.roomNumber}` })}
                        disabled={deleting}
                        leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                        className="flex-1 text-rose-700 border-rose-200 hover:bg-rose-50"
                      >
                        Xóa
                      </Button>
                      <Link
                        href={`/landlord/listings?roomId=${room.id}`}
                        className="flex-1 h-9 px-3 rounded-lg bg-primary-50 text-primary-700 hover:bg-primary-100 border border-primary-100 font-semibold text-xs inline-flex items-center justify-center gap-1 transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Đăng tin</span>
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table (>= lg) */}
          <div className="hidden lg:block">
            <Table className="text-xs min-w-[800px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Số phòng &amp; Tầng</TableHead>
                  <TableHead>Loại phòng &amp; Diện tích</TableHead>
                  <TableHead>Số người tối đa</TableHead>
                  <TableHead>Ngày trống &amp; Tiện ích</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rooms.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="p-12 text-center text-xs text-ink-muted">
                      Chưa có phòng nào trong bất động sản này. Bấm &quot;Thêm Phòng Mới&quot; để bắt đầu!
                    </TableCell>
                  </TableRow>
                ) : (
                  rooms.map((room) => {
                    const roomTypeLabel =
                      roomTypes.find((t) => t.value === room.roomType)?.label || room.roomType;
                    const roomAmenityNames = (room.amenityIds || [])
                      .map((id) => amenities.find((a) => a.id === id)?.name)
                      .filter(Boolean) as string[];
                    return (
                      <TableRow key={room.id}>
                        <TableCell>
                          <div className="font-bold text-ink-primary text-sm">Phòng {room.roomNumber}</div>
                          <div className="text-xs text-ink-muted">Tầng {room.floor} • Mã #{room.id}</div>
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-bold text-ink-primary">{roomTypeLabel}</div>
                          <div className="text-xs text-ink-muted tabular-nums">{room.areaSqm} m²</div>
                        </TableCell>
                        <TableCell className="text-xs font-medium text-ink-secondary">{room.maxOccupants} người</TableCell>
                        <TableCell className="text-xs">
                          <div className="text-xs font-bold text-ink-secondary">
                            Trống từ:{" "}
                            <span className="text-primary-700">
                              {room.availableFrom
                                ? new Date(room.availableFrom).toLocaleDateString("vi-VN")
                                : "Sẵn sàng"}
                            </span>
                          </div>
                          {roomAmenityNames.length > 0 ? (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {roomAmenityNames.slice(0, 3).map((name) => (
                                <span
                                  key={name}
                                  className="px-1.5 py-0.5 rounded bg-subtle text-ink-secondary text-xs font-semibold"
                                >
                                  {name}
                                </span>
                              ))}
                              {roomAmenityNames.length > 3 && (
                                <Badge variant="primary">+{roomAmenityNames.length - 3}</Badge>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-ink-muted">
                              {(room.amenityIds || []).length > 0
                                ? `${room.amenityIds.length} tiện ích`
                                : "Chưa chọn tiện ích"}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Select
                            aria-label={`Trạng thái phòng ${room.roomNumber}`}
                            value={room.status}
                            onChange={(e) =>
                              handleUpdateStatus(
                                room.id,
                                e.target.value as "AVAILABLE" | "RENTED" | "SUSPENDED"
                              )
                            }
                            className={cn(
                              "h-8 sm:h-8 text-xs sm:text-xs font-bold rounded-lg pr-8",
                              room.status === "AVAILABLE" &&
                                "bg-emerald-50 text-emerald-700 border-emerald-300",
                              room.status === "RENTED" &&
                                "bg-subtle text-ink-secondary border-stone-300",
                              room.status === "SUSPENDED" &&
                                "bg-rose-50 text-rose-700 border-rose-300"
                            )}
                          >
                            <option value="AVAILABLE">Còn trống</option>
                            <option value="RENTED">Đã thuê</option>
                            <option value="SUSPENDED">Tạm ngừng</option>
                          </Select>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleOpenEditRoom(room)}
                              leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                            >
                              Sửa phòng
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setDeleteTarget({ kind: "room", id: room.id, propertyId: selectedPropertyId, name: `phòng ${room.roomNumber}` })}
                              disabled={deleting}
                              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                              className="text-rose-700 border-rose-200 hover:bg-rose-50"
                            >
                              Xóa phòng
                            </Button>
                            <Link
                              href={`/landlord/listings?roomId=${room.id}`}
                              className="h-9 px-3 rounded-lg bg-primary-50 text-primary-700 hover:bg-primary-100 border border-primary-100 font-semibold text-xs inline-flex items-center gap-1 transition-colors"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Đăng tin</span>
                            </Link>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : (
        <div className="max-w-2xl mx-auto">
          <EmptyState
            icon={<Building2 className="w-6 h-6 text-primary-600" aria-hidden="true" />}
            title="Bạn chưa có tòa nhà / dãy trọ nào"
            description="Bắt đầu số hóa khu trọ của bạn bằng cách thêm tòa nhà đầu tiên, phân chia từng phòng và thiết lập biểu giá điện nước."
            action={
              <Button
                variant="primary"
                size="md"
                onClick={() => setIsCreatePropOpen(true)}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Thêm Tòa Nhà / Dãy Trọ Mới
              </Button>
            }
          />
        </div>
      )}

      {/* Modal: Create Property */}
      {isCreatePropOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsCreatePropOpen(false)}
          title="Tạo Mới Tòa Nhà / Khu Bất Động Sản"
          maxWidth="md"
        >
          <form onSubmit={handleCreateProperty} noValidate className="space-y-4">
            <div>
              <Input
                label="Tên Tòa Nhà / Dãy Trọ"
                type="text"
                required
                placeholder="VD: Chung Cư Mini Cầu Giấy 1"
                value={newPropName}
                onChange={(e) => setNewPropName(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Select
                  label="Mô hình bất động sản"
                  value={newPropType}
                  onChange={(e) => setNewPropType(e.target.value)}
                >
                  {PROPERTY_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="new-property-province" className="block text-xs font-bold text-ink-secondary uppercase">
                    Tỉnh / Thành Phố *
                  </label>
                  {provinces.length === 0 && (
                    <button
                      type="button"
                      onClick={() => loadCatalogs()}
                      disabled={loadingCatalogs}
                      className="text-xs text-primary-600 hover:underline inline-flex items-center gap-0.5"
                    >
                      <RefreshCw className={cn("w-2.5 h-2.5", loadingCatalogs && "animate-spin")} />
                      <span>{loadingCatalogs ? "Đang tải..." : "Tải lại"}</span>
                    </button>
                  )}
                </div>
                <Select
                  id="new-property-province"
                  value={newPropProvince}
                  onChange={(e) => {
                    newWardRequest.current += 1;
                    setNewPropProvince(e.target.value);
                    setNewPropWard("");
                    setWards([]);
                    setNewLocationConfirmed(false);
                  }}
                >
                  <option value="">Chọn tỉnh / thành phố...</option>
                  {availableProvinces.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.fullName || p.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-ink-secondary uppercase">
                  Phường / Xã *
                </label>
                {loadingWards && (
                  <span className="text-xs text-primary-600 font-medium inline-flex items-center gap-1">
                    <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                    <span>Đang tải...</span>
                  </span>
                )}
              </div>
              <SearchableSelect
                value={newPropWard}
                onChange={(code) => { setNewPropWard(code); setNewLocationConfirmed(false); }}
                options={availableWards.map((w) => ({
                  value: w.code,
                  label: w.fullName || w.name,
                }))}
                placeholder={loadingWards ? "Đang tải danh sách phường/xã..." : "Chọn phường / xã..."}
                searchPlaceholder="Tìm nhanh phường / xã (VD: Văn Miếu, Dịch Vọng...)"
                loading={loadingWards}
                disabled={loadingWards || availableWards.length === 0}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-secondary uppercase mb-1">
                Địa chỉ chi tiết (Số nhà, ngõ, tên đường) *
              </label>
              <AddressAutocompleteInput
                value={newPropAddress}
                onChange={(val) => { setNewPropAddress(val); setNewLocationConfirmed(false); }}
                onSelectCoords={(lat, lng) => {
                  setNewPropLat(lat);
                  setNewPropLng(lng);
                }}
                provinceName={
                  availableProvinces.find((p) => p.code === newPropProvince)?.name || "Hà Nội"
                }
                wardName={
                  availableWards.find((w) => w.code === newPropWard)?.name || ""
                }
                placeholder="VD: Số 18 Ngõ 68 Cầu Giấy hoặc gõ tên đường..."
                required
              />
            </div>

            {/* GPS Location Picker Block */}
            <div className="p-3 bg-subtle border border-stone-200 rounded-xl space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-ink-secondary uppercase flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-primary-600" />
                  <span>Tọa độ vị trí GPS (Bắt buộc xác nhận)</span>
                </label>
                <button
                  type="button"
                  onClick={() => setIsPickerOpenForCreate(true)}
                  className="text-xs text-primary-700 font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>{newPropLat != null && newPropLng != null ? "Kiểm tra / chỉnh ghim" : "Tìm địa chỉ / ghim bản đồ"}</span>
                </button>
              </div>

              {newPropLat != null && newPropLng != null ? (
                <div className="flex items-center justify-between bg-surface px-3 py-2 rounded-lg border border-stone-200 text-xs">
                  <div className="font-mono text-ink-secondary">
                    <span className="text-emerald-700 font-bold mr-1.5">Đã ghim:</span>
                    {newPropLat.toFixed(6)}, {newPropLng.toFixed(6)}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNewPropLat(null);
                      setNewPropLng(null);
                      setNewLocationConfirmed(false);
                    }}
                    className="text-xs text-rose-700 hover:underline font-medium cursor-pointer"
                  >
                    Xóa tọa độ
                  </button>
                </div>
              ) : (
                <p className="text-xs text-ink-muted leading-relaxed">
                  Mở bản đồ để tìm vị trí từ địa chỉ hoặc ghim thủ công, rồi xác nhận trước khi tạo tòa nhà.
                </p>
              )}
            </div>

            {!newLocationConfirmed && <p className="text-xs text-amber-700">Địa chỉ hiện tại chưa được xác nhận vị trí trên bản đồ.</p>}
            <div className="flex gap-3 pt-3 border-t border-stone-100">
              <Button
                variant="outline"
                size="md"
                onClick={() => setIsCreatePropOpen(false)}
                className="flex-1"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={savingProp}
                className="flex-1"
              >
                {savingProp ? "Đang lưu..." : "Xác nhận tạo"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Create Room */}
      {isCreateRoomOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsCreateRoomOpen(false)}
          title={`Thêm Phòng Trọ Mới vào ${selectedProperty?.name}`}
          maxWidth="lg"
        >
          <form onSubmit={handleCreateRoom} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Input
                  label="Số hiệu phòng"
                  type="text"
                  required
                  placeholder="VD: P.202"
                  value={newRoomNumber}
                  onChange={(e) => setNewRoomNumber(e.target.value)}
                />
              </div>

              <div>
                <Input
                  label="Tầng số"
                  type="number"
                  min={0}
                  value={newRoomFloor}
                  onChange={(e) => setNewRoomFloor(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Select
                  label="Loại phòng"
                  value={newRoomType}
                  onChange={(e) => setNewRoomType(e.target.value)}
                >
                  {roomTypes.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <Input
                  label="Diện tích (m²)"
                  type="number"
                  min={5}
                  value={newRoomArea}
                  onChange={(e) => setNewRoomArea(Number(e.target.value))}
                />
              </div>

              <div>
                <Input
                  label="Số người tối đa"
                  type="number"
                  min={1}
                  value={newRoomMaxOccupants}
                  onChange={(e) => setNewRoomMaxOccupants(Number(e.target.value))}
                />
              </div>
            </div>

            <div>
              <Input
                label="Ngày bắt đầu trống (Available From)"
                type="date"
                required
                value={newRoomAvailableFrom}
                onChange={(e) => setNewRoomAvailableFrom(e.target.value)}
              />
            </div>

            {amenities.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-ink-secondary uppercase">
                    Tiện ích trong phòng
                  </label>
                  <Badge variant="primary">{newRoomAmenities.length} đã chọn</Badge>
                </div>
                <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-3 rounded-2xl border border-stone-200 bg-subtle/50">
                  {amenities.map((amenity) => {
                    const checked = newRoomAmenities.includes(amenity.id);
                    return (
                      <button
                        type="button"
                        key={amenity.id}
                        onClick={() => toggleAmenitySelection(amenity.id, false)}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 shadow-card cursor-pointer",
                          checked
                            ? "bg-primary-600 text-white border-primary-600 shadow-card"
                            : "bg-surface text-ink-secondary border-stone-200 hover:border-stone-300 hover:bg-subtle"
                        )}
                      >
                        {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span>{formatAmenityName(amenity.name)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-3 border-t border-stone-100">
              <Button
                variant="outline"
                size="md"
                onClick={() => setIsCreateRoomOpen(false)}
                className="flex-1"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={savingRoom}
                className="flex-1"
              >
                {savingRoom ? "Đang lưu..." : "Xác nhận thêm"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Edit Property (PATCH /api/v1/properties/{id}) */}
      {isEditPropOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsEditPropOpen(false)}
          title="Cập Nhật Thông Tin Tòa Nhà / Dãy Trọ"
          maxWidth="md"
        >
          <form onSubmit={handleUpdateProperty} noValidate className="space-y-4">
            <div>
              <Input
                label="Tên Tòa Nhà / Dãy Trọ"
                type="text"
                required
                value={editPropName}
                onChange={(e) => setEditPropName(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Select
                  label="Mô hình bất động sản"
                  value={editPropType}
                  onChange={(e) => setEditPropType(e.target.value)}
                >
                  {PROPERTY_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="edit-property-province" className="block text-xs font-bold text-ink-secondary uppercase">
                    Tỉnh / Thành Phố *
                  </label>
                  {provinces.length === 0 && (
                    <button
                      type="button"
                      onClick={() => loadCatalogs()}
                      disabled={loadingCatalogs}
                      className="text-xs text-primary-600 hover:underline inline-flex items-center gap-0.5"
                    >
                      <RefreshCw className={cn("w-2.5 h-2.5", loadingCatalogs && "animate-spin")} />
                      <span>{loadingCatalogs ? "Đang tải..." : "Tải lại"}</span>
                    </button>
                  )}
                </div>
                <Select
                  id="edit-property-province"
                  value={editPropProvince}
                  onChange={(e) => {
                    editWardRequest.current += 1;
                    setEditPropProvince(e.target.value);
                    setEditPropWard("");
                    setEditPropWards([]);
                    setEditLocationConfirmed(false);
                  }}
                >
                  <option value="">Chọn tỉnh / thành phố...</option>
                  {availableProvinces.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.fullName || p.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-ink-secondary uppercase">
                  Phường / Xã *
                </label>
                {loadingEditWards && (
                  <span className="text-xs text-primary-600 font-medium inline-flex items-center gap-1">
                    <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                    <span>Đang tải...</span>
                  </span>
                )}
              </div>
              <SearchableSelect
                value={editPropWard}
                onChange={(code) => { setEditPropWard(code); setEditLocationConfirmed(false); }}
                options={availableEditWards.map((w) => ({
                  value: w.code,
                  label: w.fullName || w.name,
                }))}
                placeholder={loadingEditWards ? "Đang tải danh sách phường/xã..." : "Chọn phường / xã..."}
                searchPlaceholder="Tìm nhanh phường / xã (VD: Bến Nghé, Thảo Điền...)"
                loading={loadingEditWards}
                disabled={loadingEditWards || availableEditWards.length === 0}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-secondary uppercase mb-1">
                Địa chỉ chi tiết (Số nhà, ngõ, tên đường) *
              </label>
              <AddressAutocompleteInput
                value={editPropAddress}
                onChange={(val) => { setEditPropAddress(val); setEditLocationConfirmed(false); }}
                onSelectCoords={(lat, lng) => {
                  setEditPropLat(lat);
                  setEditPropLng(lng);
                }}
                provinceName={
                  availableProvinces.find((p) => p.code === editPropProvince)?.name || "Hà Nội"
                }
                wardName={
                  availableEditWards.find((w) => w.code === editPropWard)?.name || ""
                }
                placeholder="VD: Số 18 Ngõ 68 Cầu Giấy hoặc gõ tên đường..."
                required
              />
            </div>

            {/* GPS Location Picker Block for Edit */}
            <div className="p-3 bg-subtle border border-stone-200 rounded-xl space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-ink-secondary uppercase flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-primary-600" />
                  <span>Tọa độ vị trí GPS (Bắt buộc xác nhận)</span>
                </label>
                <button
                  type="button"
                  onClick={() => setIsPickerOpenForEdit(true)}
                  className="text-xs text-primary-700 font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>{editPropLat != null && editPropLng != null ? "Kiểm tra / chỉnh ghim" : "Tìm địa chỉ / ghim bản đồ"}</span>
                </button>
              </div>

              {editPropLat != null && editPropLng != null ? (
                <div className="flex items-center justify-between bg-surface px-3 py-2 rounded-lg border border-stone-200 text-xs">
                  <div className="font-mono text-ink-secondary">
                    <span className="text-emerald-700 font-bold mr-1.5">Đã ghim:</span>
                    {editPropLat.toFixed(6)}, {editPropLng.toFixed(6)}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditPropLat(null);
                      setEditPropLng(null);
                      setEditLocationConfirmed(false);
                    }}
                    className="text-xs text-rose-700 hover:underline font-medium cursor-pointer"
                  >
                    Xóa tọa độ
                  </button>
                </div>
              ) : (
                <p className="text-xs text-ink-muted leading-relaxed">
                  Tòa nhà hiện chưa có tọa độ ghim tay. Bấm <strong>&quot;Ghim trên bản đồ&quot;</strong> để chọn vị trí chính xác trên bản đồ.
                </p>
              )}
            </div>

            <div className="flex gap-3 pt-3 border-t border-stone-100">
              <Button
                variant="outline"
                size="md"
                onClick={() => setIsEditPropOpen(false)}
                className="flex-1"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={updatingProp}
                className="flex-1"
              >
                {updatingProp ? "Đang cập nhật..." : "Lưu thay đổi"}
              </Button>
            </div>
            {!editLocationConfirmed && <p className="text-xs text-amber-700">Địa chỉ hiện tại chưa được xác nhận vị trí trên bản đồ.</p>}
          </form>
        </Modal>
      )}

      {/* Modal: Edit Room (PATCH /api/v1/properties/{propertyId}/rooms/{roomId}) */}
      {isEditRoomOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsEditRoomOpen(false)}
          title={`Chỉnh Sửa Thông Tin Phòng ${editRoomNumber}`}
          maxWidth="lg"
        >
          <form onSubmit={handleUpdateRoom} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Input
                  label="Số hiệu phòng"
                  type="text"
                  required
                  value={editRoomNumber}
                  onChange={(e) => setEditRoomNumber(e.target.value)}
                />
              </div>

              <div>
                <Input
                  label="Tầng số"
                  type="number"
                  min={0}
                  value={editRoomFloor}
                  onChange={(e) => setEditRoomFloor(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Select
                  label="Loại phòng"
                  value={editRoomType}
                  onChange={(e) => setEditRoomType(e.target.value)}
                >
                  {roomTypes.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <Input
                  label="Diện tích (m²)"
                  type="number"
                  min={5}
                  value={editRoomArea}
                  onChange={(e) => setEditRoomArea(Number(e.target.value))}
                />
              </div>

              <div>
                <Input
                  label="Số người tối đa"
                  type="number"
                  min={1}
                  value={editRoomMaxOccupants}
                  onChange={(e) => setEditRoomMaxOccupants(Number(e.target.value))}
                />
              </div>
            </div>

            <div>
              <Input
                label="Ngày bắt đầu trống (Available From)"
                type="date"
                required
                value={editRoomAvailableFrom}
                onChange={(e) => setEditRoomAvailableFrom(e.target.value)}
              />
            </div>

            {amenities.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-ink-secondary uppercase">
                    Tiện ích trong phòng
                  </label>
                  <Badge variant="primary">{editRoomAmenities.length} đã chọn</Badge>
                </div>
                <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-3 rounded-2xl border border-stone-200 bg-subtle/50">
                  {amenities.map((amenity) => {
                    const checked = editRoomAmenities.includes(amenity.id);
                    return (
                      <button
                        type="button"
                        key={amenity.id}
                        onClick={() => toggleAmenitySelection(amenity.id, true)}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 shadow-card cursor-pointer",
                          checked
                            ? "bg-primary-600 text-white border-primary-600 shadow-card"
                            : "bg-surface text-ink-secondary border-stone-200 hover:border-stone-300 hover:bg-subtle"
                        )}
                      >
                        {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span>{formatAmenityName(amenity.name)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-3 border-t border-stone-100">
              <Button
                variant="outline"
                size="md"
                onClick={() => setIsEditRoomOpen(false)}
                className="flex-1"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={updatingRoom}
                className="flex-1"
              >
                {updatingRoom ? "Đang cập nhật..." : "Lưu thay đổi phòng"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Map Location Picker Modal for Create Property */}
      {isPickerOpenForCreate && (
        <MapLocationPickerModal
          isOpen={true}
          onClose={() => setIsPickerOpenForCreate(false)}
          initialLatitude={newPropLat}
          initialLongitude={newPropLng}
          addressQuery={{ addressDetail: newPropAddress, provinceCode: newPropProvince, wardCode: newPropWard }}
          addressContext={[
            newPropAddress,
            availableWards.find((w) => w.code === newPropWard)?.name,
            availableProvinces.find((p) => p.code === newPropProvince)?.name,
            "Việt Nam",
          ]
            .filter(Boolean)
            .join(", ")}
          onConfirm={({ latitude, longitude, address }) => {
            setNewPropLat(latitude);
            setNewPropLng(longitude);
            setNewLocationConfirmed(true);
            if (address) {
              const detail = address.addressDetail?.trim();
              if (detail) {
                setNewPropAddress(detail);
              }
              if (address.provinceCode) {
                pendingNewWard.current = address.wardCode ?? null;
                setNewPropProvince(address.provinceCode);
                loadWardsForProvince(address.provinceCode, address.wardCode ?? undefined);
              } else if (address.wardCode) {
                setNewPropWard(address.wardCode);
              }
            }
            showToast(`Đã ghim tọa độ GPS: ${latitude}, ${longitude}`, "success");
          }}
        />
      )}

      {deleteTarget && (
        <Modal
          isOpen={true}
          onClose={() => { if (!deleting) setDeleteTarget(null); }}
          title={deleteTarget.kind === "property" ? "Xóa tòa nhà" : "Xóa phòng"}
          maxWidth="sm"
        >
          <p className="text-sm text-ink-primary break-words">
            Bạn muốn xóa <strong>{deleteTarget.name}</strong> khỏi danh sách quản lý?
          </p>
          <p className="text-xs text-ink-muted mt-2">
            {deleteTarget.kind === "room"
              ? "Tin đăng liên quan cũng sẽ bị xóa và lịch xem đang chờ hoặc đã xác nhận sẽ bị hủy. Lịch sử xem phòng và hội thoại vẫn được giữ lại."
              : "Bạn cần xóa các phòng trước khi xóa tòa nhà."}
          </p>
          <div className="flex gap-3 mt-5">
            <Button variant="outline" size="md" disabled={deleting} onClick={() => setDeleteTarget(null)} className="flex-1">
              Hủy
            </Button>
            <Button variant="danger" size="md" loading={deleting} onClick={handleDelete} className="flex-1">
              {deleting ? "Đang xóa..." : "Xác nhận xóa"}
            </Button>
          </div>
        </Modal>
      )}

      {/* Map Location Picker Modal for Edit Property */}
      {isPickerOpenForEdit && (
        <MapLocationPickerModal
          isOpen={true}
          onClose={() => setIsPickerOpenForEdit(false)}
          initialLatitude={editPropLat}
          initialLongitude={editPropLng}
          addressQuery={{ addressDetail: editPropAddress, provinceCode: editPropProvince, wardCode: editPropWard }}
          addressContext={[
            editPropAddress,
            availableEditWards.find((w) => w.code === editPropWard)?.name,
            availableProvinces.find((p) => p.code === editPropProvince)?.name,
            "Việt Nam",
          ]
            .filter(Boolean)
            .join(", ")}
          onConfirm={({ latitude, longitude, address }) => {
            setEditPropLat(latitude);
            setEditPropLng(longitude);
            setEditLocationConfirmed(true);
            if (address) {
              const detail = address.addressDetail?.trim();
              if (detail) {
                setEditPropAddress(detail);
              }
              if (address.provinceCode) {
                pendingEditWard.current = address.wardCode ?? null;
                setEditPropProvince(address.provinceCode);
                loadEditWardsForProvince(address.provinceCode, address.wardCode ?? undefined);
              } else if (address.wardCode) {
                setEditPropWard(address.wardCode);
              }
            }
            showToast(`Đã cập nhật tọa độ GPS: ${latitude}, ${longitude}`, "success");
          }}
        />
      )}
    </div>
  );
}

export default function LandlordPropertiesPage() {
  return <RoleGuard role="Landlord"><LandlordPropertiesPageContent /></RoleGuard>;
}
