import { useState, useMemo, useEffect } from "react";
import { ASSISTANT as A } from "@/lib/assistant";
import Header from "@/components/Header";
import { AppCarCard, SmartRail } from "@/components/eveevo/AppUI";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import { keepPreviousData } from "@tanstack/react-query";
import { useAuth } from "@/_core/hooks/useAuth";
import { Battery, Car, Heart, Search, Zap, Save, Bookmark, GitCompare, X, CalendarPlus, Images, Store, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import TestDriveBookingDialog from "@/components/TestDriveBookingDialog";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { AffordCard } from "@/components/eveevo/Afford";

export default function Browse() {
  const [location, navigate] = useLocation();
  const { isAuthenticated, user } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMake, setSelectedMake] = useState<string>("");
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [selectedDealer, setSelectedDealer] = useState<string>("");
  const [priceRange, setPriceRange] = useState([0, 100000]);
  const [rangeFilter, setRangeFilter] = useState([0, 400]);
  const [mileageFilter, setMileageFilter] = useState([0, 100000]);
  const [condition, setCondition] = useState<"all" | "new" | "used">("all");
  const [fuel, setFuel] = useState<"all" | "Electric" | "Hybrid">("all");
  const [drivetrainFilter, setDrivetrainFilter] = useState<string[]>([]);
  const [rebeccaReviewedOnly, setRebeccaReviewedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<string>("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 24;
  
  // Save search dialog state
  const [saveSearchOpen, setSaveSearchOpen] = useState(false);
  const [searchName, setSearchName] = useState("");
  
  // Comparison state
  const [compareIds, setCompareIds] = useState<number[]>([]);
  
  // Load comparison IDs from localStorage
  useEffect(() => {
    const stored = localStorage.getItem("compareVehicles");
    if (stored) {
      try {
        setCompareIds(JSON.parse(stored));
      } catch (e) {
        console.error("Failed to parse compare vehicles:", e);
      }
    }
  }, []);
  
  const toggleCompare = (carId: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    let newIds: number[];
    if (compareIds.includes(carId)) {
      newIds = compareIds.filter(id => id !== carId);
    } else {
      if (compareIds.length >= 4) {
        toast.error("You can compare up to 4 vehicles at a time");
        return;
      }
      newIds = [...compareIds, carId];
    }
    
    setCompareIds(newIds);
    localStorage.setItem("compareVehicles", JSON.stringify(newIds));
  };

  // Read URL parameters and set filters
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    
    // Body type filter
    const q = params.get('search');
    if (q) setSearchTerm(q);
    const bodyType = params.get('bodyType');
    if (bodyType) {
      // Note: This would need proper body type filtering in the backend
      setSearchTerm(bodyType);
    }
    
    // Fuel (the menu's "Hybrid Cars" link is /browse?fuelType=Hybrid)
    const fuelParam = params.get('fuelType');
    setFuel(/^hybrid$/i.test(fuelParam ?? '') ? "Hybrid" : /^electric$/i.test(fuelParam ?? '') ? "Electric" : "all");

    // Price range filters
    const minPrice = params.get('minPrice');
    const maxPrice = params.get('maxPrice');
    if (minPrice || maxPrice) {
      setPriceRange([
        minPrice ? parseInt(minPrice) : 0,
        maxPrice ? parseInt(maxPrice) : 100000
      ]);
    }
    
    // Range filters
    const minRange = params.get('minRange');
    const maxRange = params.get('maxRange');
    if (minRange || maxRange) {
      setRangeFilter([
        minRange ? parseInt(minRange) : 0,
        maxRange ? parseInt(maxRange) : 400
      ]);
    }
  }, [location]);

  // Saved searches
  const { data: savedSearches } = trpc.savedSearches.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const saveSearchMutation = trpc.savedSearches.save.useMutation({
    onSuccess: () => {
      toast.success("Search saved successfully!");
      setSaveSearchOpen(false);
      setSearchName("");
    },
    onError: () => {
      toast.error("Failed to save search. Please try again.");
    },
  });
  const deleteSearchMutation = trpc.savedSearches.delete.useMutation({
    onSuccess: () => {
      toast.success("Search deleted successfully!");
    },
  });
  const utils = trpc.useUtils();

  // Favorites
  const { data: favoritesList } = trpc.favorites.list.useQuery(undefined, { enabled: isAuthenticated });
  const favoritedIds = new Set((favoritesList ?? []).map((f: any) => f.favorite?.carId ?? f.car?.id));
  const addFavoriteMutation = trpc.favorites.add.useMutation({
    onSuccess: () => { utils.favorites.list.invalidate(); toast.success('Added to favourites'); },
    onError: () => toast.error('Failed to save favourite'),
  });
  const removeFavoriteMutation = trpc.favorites.remove.useMutation({
    onSuccess: () => { utils.favorites.list.invalidate(); toast.success('Removed from favourites'); },
  });
  const toggleFavorite = (carId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!isAuthenticated) { toast.info('Sign in to save favourites'); return; }
    if (favoritedIds.has(carId)) {
      removeFavoriteMutation.mutate({ carId });
    } else {
      addFavoriteMutation.mutate({ carId });
    }
  };

  // Fetch dealers for filter
  const { data: dealersList } = trpc.dealers.listForFilter.useQuery();

  // Search text goes to the server a moment after typing stops.
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300);
    return () => clearTimeout(t);
  }, [searchTerm]);

  // The server filters, sorts and pages every listed car; this page fetches
  // one page of itemsPerPage at a time plus the total that matches.
  const { data: carsData, isLoading, isFetching } = trpc.cars.list.useQuery({
    make: selectedMake && selectedMake !== 'all_makes' ? selectedMake : undefined,
    model: selectedModel || undefined,
    dealerId: selectedDealer && selectedDealer !== 'all_dealers' ? parseInt(selectedDealer) : undefined,
    minPrice: priceRange[0] > 0 ? priceRange[0] : undefined,
    maxPrice: priceRange[1] < 100000 ? priceRange[1] : undefined,
    minRange: rangeFilter[0] > 0 ? rangeFilter[0] : undefined,
    maxRange: rangeFilter[1] < 400 ? rangeFilter[1] : undefined,
    minMileage: mileageFilter[0] > 0 ? mileageFilter[0] : undefined,
    maxMileage: mileageFilter[1] < 100000 ? mileageFilter[1] : undefined,
    condition: condition === "all" ? undefined : condition,
    fuelType: fuel === "all" ? undefined : fuel,
    search: debouncedSearch || undefined,
    drivetrainTypes: drivetrainFilter.length ? (drivetrainFilter as ("BEV" | "PHEV" | "HEV" | "MHEV")[]) : undefined,
    reviewedOnly: rebeccaReviewedOnly || undefined,
    sort: sortBy as "newest" | "price-low" | "price-high" | "mileage-low" | "range-high",
    withTotal: true,
    limit: itemsPerPage,
    offset: (currentPage - 1) * itemsPerPage,
  }, { placeholderData: keepPreviousData });
  const pageCars = carsData?.cars ?? [];
  const totalCars = carsData?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCars / itemsPerPage));

  // Every make on sale, not only those on the current page.
  const { data: makesList } = trpc.cars.makes.useQuery();
  const makes = useMemo(() => (makesList ?? []).map((m) => m.make), [makesList]);

  // Save search handler
  const handleSaveSearch = () => {
    if (!searchName.trim()) {
      toast.error("Please enter a name for your search");
      return;
    }
    
    const searchParams = {
      make: selectedMake && selectedMake !== 'all_makes' ? selectedMake : undefined,
      model: selectedModel || undefined,
      minPrice: priceRange[0] > 0 ? priceRange[0] : undefined,
      maxPrice: priceRange[1] < 100000 ? priceRange[1] : undefined,
      minRange: rangeFilter[0] > 0 ? rangeFilter[0] : undefined,
      maxRange: rangeFilter[1] < 400 ? rangeFilter[1] : undefined,
      minMileage: mileageFilter[0] > 0 ? mileageFilter[0] : undefined,
      maxMileage: mileageFilter[1] < 100000 ? mileageFilter[1] : undefined,
      condition: condition === "all" ? undefined : condition,
      sortBy,
    };
    
    saveSearchMutation.mutate({
      name: searchName,
      searchParams,
    });
  };
  
  // Load saved search
  const handleLoadSearch = (search: any) => {
    const params = search.searchParams;
    if (params.make) setSelectedMake(params.make);
    if (params.model) setSelectedModel(params.model);
    if (params.minPrice || params.maxPrice) {
      setPriceRange([params.minPrice || 0, params.maxPrice || 100000]);
    }
    if (params.minRange || params.maxRange) {
      setRangeFilter([params.minRange || 0, params.maxRange || 400]);
    }
    if (params.minMileage || params.maxMileage) {
      setMileageFilter([params.minMileage || 0, params.maxMileage || 100000]);
    }
    if (params.condition) setCondition(params.condition);
    if (params.sortBy) setSortBy(params.sortBy);
    toast.success(`Loaded search: ${search.name}`);
  };

  // Mobile filter panel toggle
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Reset to page 1 when filters or the sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedMake, selectedModel, selectedDealer, priceRange, rangeFilter, mileageFilter, condition, fuel, debouncedSearch, drivetrainFilter, rebeccaReviewedOnly, sortBy]);

  // Back to the top of the results when the page changes
  useEffect(() => {
    if (currentPage > 1) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [currentPage]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      
      <SmartRail />
      <main className="flex-1 pb-8">
        {/* The app's "Search EVs" header with its three search tabs */}
        <section className="relative mb-8 overflow-hidden bg-gradient-to-r from-[#a9b48f] via-[#9bc495] to-[#8fd09a]">
          <img src="/app/hero-road.webp" alt="" className="eveevo-kenburns absolute inset-0 h-full w-full object-cover opacity-20 mix-blend-multiply" />
          <div className="container relative py-10 text-center">
            <h1 className="text-4xl font-medium text-[#12130e] md:text-5xl">Search EVs</h1>
            <p className="mt-2 text-[#12130e]/75">Thousands of cars from UK dealers, the same as in the EVEEVO app</p>
            <nav className="mx-auto mt-6 flex max-w-xl justify-center gap-2 rounded-2xl bg-white/40 p-1.5 backdrop-blur">
              <Link href="/lifestyle-search" className="flex-1 rounded-xl px-4 py-2.5 text-[#30302e] transition hover:bg-white/60">My LifeStyle</Link>
              <span className="flex-1 rounded-xl bg-white px-4 py-2.5 font-semibold text-[#5c927a] shadow">Classic Search</span>
              <Link href="/dealerclaw-cars" className="flex-1 rounded-xl px-4 py-2.5 text-[#30302e] transition hover:bg-white/60">Petrol &amp; Diesel</Link>
            </nav>
          </div>
        </section>
        <div className="container">
          <div className="mb-8"><AffordCard compact /></div>

          {/* Mobile Filter Toggle */}
          <div className="lg:hidden mb-4">
            <Button
              variant="outline"
              className="w-full flex items-center gap-2"
              onClick={() => setShowMobileFilters(!showMobileFilters)}
            >
              <SlidersHorizontal className="w-4 h-4" />
              {showMobileFilters ? "Hide Filters" : "Show Filters"}
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Filters Sidebar */}
            <aside className={`lg:col-span-1 ${showMobileFilters ? 'block' : 'hidden lg:block'}`}>
              <Card className="sticky top-20">
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Search className="w-5 h-5 mr-2" />
                    Filters
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Search */}
                  <div>
                    <Label htmlFor="search">Search</Label>
                    <Input
                      id="search"
                      placeholder="Search make, model..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>

                  {/* Condition */}
                  <div>
                    <Label>Condition</Label>
                    <Select value={condition} onValueChange={(value: any) => setCondition(value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All</SelectItem>
                        <SelectItem value="new">New</SelectItem>
                        <SelectItem value="used">Used</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Fuel */}
                  <div>
                    <Label>Fuel</Label>
                    <Select value={fuel} onValueChange={(value: any) => setFuel(value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Electric &amp; hybrid</SelectItem>
                        <SelectItem value="Electric">Electric only</SelectItem>
                        <SelectItem value="Hybrid">Hybrid only</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Make */}
                  <div>
                    <Label>Make</Label>
                    <Select value={selectedMake} onValueChange={setSelectedMake}>
                      <SelectTrigger>
                        <SelectValue placeholder="All makes" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all_makes">All makes</SelectItem>
                        {makes.map((make) => (
                          <SelectItem key={make} value={make}>
                            {make}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Dealer */}
                  <div>
                    <Label>Dealer</Label>
                    <Select value={selectedDealer} onValueChange={setSelectedDealer}>
                      <SelectTrigger>
                        <SelectValue placeholder="All dealers" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all_dealers">All dealers</SelectItem>
                        {dealersList?.map((dealer: any) => (
                          <SelectItem key={dealer.id} value={dealer.id.toString()}>
                            {dealer.name} ({dealer.vehicleCount})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Price Range */}
                  <div>
                    <Label>
                      Price Range: £{priceRange[0].toLocaleString()} - £{priceRange[1].toLocaleString()}
                    </Label>
                    <Slider
                      min={0}
                      max={100000}
                      step={1000}
                      value={priceRange}
                      onValueChange={setPriceRange}
                      className="mt-2"
                    />
                  </div>

                  {/* Range Filter */}
                  <div>
                    <Label>
                      Electric Range: {rangeFilter[0]} - {rangeFilter[1]} miles
                    </Label>
                    <Slider
                      min={0}
                      max={400}
                      step={10}
                      value={rangeFilter}
                      onValueChange={setRangeFilter}
                      className="mt-2"
                    />
                  </div>

                  {/* Mileage Filter */}
                  <div>
                    <Label>
                      Mileage: {mileageFilter[0].toLocaleString()} - {mileageFilter[1].toLocaleString()} miles
                    </Label>
                    <Slider
                      min={0}
                      max={100000}
                      step={5000}
                      value={mileageFilter}
                      onValueChange={setMileageFilter}
                      className="mt-2"
                    />
                  </div>

                  {/* Rebecca Reviewed Filter */}
                  <div>
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <input
                        type="checkbox"
                        className="rounded border-border accent-primary w-4 h-4"
                        checked={rebeccaReviewedOnly}
                        onChange={(e) => setRebeccaReviewedOnly(e.target.checked)}
                      />
                      <span className="text-sm font-medium text-violet-600">⭐ {A.reviewed} only</span>
                    </label>
                  </div>

                  {/* Drivetrain Type Filter */}
                  <div>
                    <Label className="mb-2 block">Drivetrain Type</Label>
                    <div className="space-y-2">
                      {([
                        { value: 'BEV', label: '⚡ Battery Electric (BEV)', color: 'text-[#5C927A]' },
                        { value: 'PHEV', label: '🔌 Plug-in Hybrid (PHEV)', color: 'text-blue-600' },
                        { value: 'HEV', label: '🔋 Hybrid (HEV)', color: 'text-yellow-600' },
                        { value: 'MHEV', label: '⚙️ Mild Hybrid (MHEV)', color: 'text-orange-500' },
                      ] as const).map(({ value, label, color }) => (
                        <label key={value} className="flex items-center gap-2 cursor-pointer group">
                          <input
                            type="checkbox"
                            className="rounded border-border accent-primary w-4 h-4"
                            checked={drivetrainFilter.includes(value)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setDrivetrainFilter(prev => [...prev, value]);
                              } else {
                                setDrivetrainFilter(prev => prev.filter(v => v !== value));
                              }
                            }}
                          />
                          <span className={`text-sm font-medium ${color}`}>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Save Search */}
                  {isAuthenticated && (
                    <Dialog open={saveSearchOpen} onOpenChange={setSaveSearchOpen}>
                      <DialogTrigger asChild>
                        <Button variant="default" className="w-full">
                          <Save className="mr-2 h-4 w-4" />
                          Save Search
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Save Current Search</DialogTitle>
                          <DialogDescription>
                            Save your current filters and sorting preferences to quickly access them later.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label htmlFor="search-name">Search Name</Label>
                            <Input
                              id="search-name"
                              placeholder="e.g., Budget EVs under £30k"
                              value={searchName}
                              onChange={(e) => setSearchName(e.target.value)}
                            />
                          </div>
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => setSaveSearchOpen(false)}>
                            Cancel
                          </Button>
                          <Button onClick={handleSaveSearch} disabled={saveSearchMutation.isPending}>
                            {saveSearchMutation.isPending ? "Saving..." : "Save"}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  )}

                  {/* Saved Searches */}
                  {isAuthenticated && savedSearches && savedSearches.length > 0 && (
                    <div className="space-y-2">
                      <Label>My Saved Searches</Label>
                      <div className="space-y-2">
                        {savedSearches.map((search) => (
                          <div key={search.id} className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1 justify-start"
                              onClick={() => handleLoadSearch(search)}
                            >
                              <Bookmark className="mr-2 h-3 w-3" />
                              {search.name}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                deleteSearchMutation.mutate({ id: search.id });
                                utils.savedSearches.list.invalidate();
                              }}
                            >
                              ×
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Reset Filters */}
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      setSearchTerm("");
                      setSelectedMake("");
                      setSelectedModel("");
                      setPriceRange([0, 100000]);
                      setRangeFilter([0, 400]);
                      setMileageFilter([0, 100000]);
                      setCondition("all");
                      setDrivetrainFilter([]);
                      setRebeccaReviewedOnly(false);
                    }}
                  >
                    Reset Filters
                  </Button>
                </CardContent>
              </Card>
            </aside>

            {/* Cars Grid */}
            <div className="min-w-0 lg:col-span-3">
              {isLoading ? (
                <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <Card key={i} className="animate-pulse">
                      <div className="h-48 bg-muted" />
                      <CardHeader>
                        <div className="h-6 bg-muted rounded mb-2" />
                        <div className="h-4 bg-muted rounded w-2/3" />
                      </CardHeader>
                    </Card>
                  ))}
                </div>
              ) : pageCars.length > 0 ? (
                <>
                  <div className="mb-4 flex items-center justify-between flex-wrap gap-4">
                    <div className="text-sm text-muted-foreground">
                      Showing {((currentPage - 1) * itemsPerPage) + 1}-{Math.min(currentPage * itemsPerPage, totalCars)} of {totalCars.toLocaleString("en-GB")} vehicles
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <Label className="text-sm">Sort by:</Label>
                        <Select value={sortBy} onValueChange={setSortBy}>
                          <SelectTrigger className="w-[180px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="newest">Newest First</SelectItem>
                            <SelectItem value="price-low">Price: Low to High</SelectItem>
                            <SelectItem value="price-high">Price: High to Low</SelectItem>
                            <SelectItem value="mileage-low">Mileage: Low to High</SelectItem>
                            <SelectItem value="range-high">Range: Longest First</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Page {currentPage.toLocaleString("en-GB")} of {totalPages.toLocaleString("en-GB")}
                      </div>
                    </div>
                  </div>
                  <div className={`grid md:grid-cols-2 xl:grid-cols-3 gap-6 transition-opacity ${isFetching ? "opacity-60" : ""}`}>
                    {pageCars.map((car) => (
                      <AppCarCard key={car.id} car={car} />
                    ))}
                  </div>
                  
                  {/* Pagination Controls */}
                  {totalPages > 1 && (
                    <div className="mt-8 flex items-center justify-center gap-2">
                      <Button
                        variant="outline"
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                      >
                        Previous
                      </Button>
                      
                      <div className="flex gap-1">
                        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                          let pageNum;
                          if (totalPages <= 5) {
                            pageNum = i + 1;
                          } else if (currentPage <= 3) {
                            pageNum = i + 1;
                          } else if (currentPage >= totalPages - 2) {
                            pageNum = totalPages - 4 + i;
                          } else {
                            pageNum = currentPage - 2 + i;
                          }
                          
                          return (
                            <Button
                              key={pageNum}
                              variant={currentPage === pageNum ? "default" : "outline"}
                              onClick={() => setCurrentPage(pageNum)}
                              className="w-10"
                            >
                              {pageNum}
                            </Button>
                          );
                        })}
                      </div>
                      
                      <Button
                        variant="outline"
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                      >
                        Next
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <Card>
                  <CardContent className="py-12 text-center">
                    <Car className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-lg text-muted-foreground mb-4">
                      No vehicles found matching your criteria
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSearchTerm("");
                        setSelectedMake("");
                        setPriceRange([0, 100000]);
                        setRangeFilter([0, 400]);
                        setCondition("all");
                      }}
                    >
                      Clear Filters
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </main>
      
      {/* Floating Comparison Bar */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-primary text-primary-foreground shadow-lg border-t z-50">
          <div className="container py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <GitCompare className="h-5 w-5" />
                <span className="font-semibold">
                  {compareIds.length} vehicle{compareIds.length !== 1 ? 's' : ''} selected for comparison
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setCompareIds([]);
                    localStorage.removeItem("compareVehicles");
                  }}
                >
                  <X className="h-4 w-4 mr-1" />
                  Clear
                </Button>
                <Link href="/compare">
                  <Button variant="secondary" size="sm" disabled={compareIds.length < 2}>
                    Compare Now ({compareIds.length}/4)
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
