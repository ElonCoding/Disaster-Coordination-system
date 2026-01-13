-- Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS postgis_topology;
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;
CREATE EXTENSION IF NOT EXISTS postgis_tiger_geocoder;

-- Create schema
CREATE SCHEMA IF NOT EXISTS disaster_coordination;
SET search_path TO disaster_coordination, public;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(100) PRIMARY KEY,
    phone VARCHAR(15) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE,
    password VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('citizen', 'responder', 'verifier', 'admin', 'super_admin')),
    organization VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    reputation_score INTEGER DEFAULT 100,
    languages TEXT[], -- Array of language codes
    location GEOGRAPHY(POINT, 4326), -- User's current location
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_login TIMESTAMP WITH TIME ZONE
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_location ON users USING GIST(location);

-- Incidents table
CREATE TABLE IF NOT EXISTS incidents (
    id VARCHAR(100) PRIMARY KEY,
    reporter_id VARCHAR(100) REFERENCES users(id),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    incident_type VARCHAR(100) NOT NULL, -- flood, earthquake, fire, etc.
    severity VARCHAR(20) CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    status VARCHAR(50) DEFAULT 'reported' CHECK (status IN ('reported', 'verified', 'assigned', 'in_progress', 'resolved', 'closed')),
    location GEOGRAPHY(POINT, 4326) NOT NULL,
    location_description TEXT,
    images TEXT[], -- Array of image URLs
    verified_by VARCHAR(100) REFERENCES users(id),
    verified_at TIMESTAMP WITH TIME ZONE,
    assigned_to VARCHAR(100) REFERENCES users(id),
    assigned_at TIMESTAMP WITH TIME ZONE,
    resolved_at TIMESTAMP WITH TIME ZONE,
    affected_area GEOGRAPHY(POLYGON, 4326), -- Estimated affected area
    population_affected INTEGER,
    estimated_damage DECIMAL(15, 2),
    weather_conditions JSONB,
    metadata JSONB, -- Additional incident-specific data
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for incidents
CREATE INDEX IF NOT EXISTS idx_incidents_reporter ON incidents(reporter_id);
CREATE INDEX IF NOT EXISTS idx_incidents_type ON incidents(incident_type);
CREATE INDEX IF NOT EXISTS idx_incidents_severity ON incidents(severity);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents(status);
CREATE INDEX IF NOT EXISTS idx_incidents_location ON incidents USING GIST(location);
CREATE INDEX IF NOT EXISTS idx_incidents_created ON incidents(created_at);
CREATE INDEX IF NOT EXISTS idx_incidents_verified ON incidents(verified_by);
CREATE INDEX IF NOT EXISTS idx_incidents_assigned ON incidents(assigned_to);

-- Spatial index for faster geographic queries
CREATE INDEX IF NOT EXISTS idx_incidents_spatial ON incidents USING GIST(location);

-- Reports table (individual reports that may be grouped into incidents)
CREATE TABLE IF NOT EXISTS reports (
    id VARCHAR(100) PRIMARY KEY,
    reporter_id VARCHAR(100) REFERENCES users(id),
    incident_id VARCHAR(100) REFERENCES incidents(id),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    incident_type VARCHAR(100),
    severity VARCHAR(20) CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    location GEOGRAPHY(POINT, 4326) NOT NULL,
    location_description TEXT,
    images TEXT[],
    verification_status VARCHAR(50) DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected', 'duplicate')),
    verification_score DECIMAL(3, 2), -- AI verification score (0.00 to 1.00)
    verified_by VARCHAR(100) REFERENCES users(id),
    verified_at TIMESTAMP WITH TIME ZONE,
    verification_notes TEXT,
    is_duplicate BOOLEAN DEFAULT false,
    duplicate_of VARCHAR(100) REFERENCES reports(id),
    reliability_score INTEGER DEFAULT 50, -- Based on reporter history
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for reports
CREATE INDEX IF NOT EXISTS idx_reports_reporter ON reports(reporter_id);
CREATE INDEX IF NOT EXISTS idx_reports_incident ON reports(incident_id);
CREATE INDEX IF NOT EXISTS idx_reports_type ON reports(incident_type);
CREATE INDEX IF NOT EXISTS idx_reports_verification ON reports(verification_status);
CREATE INDEX IF NOT EXISTS idx_reports_location ON reports USING GIST(location);
CREATE INDEX IF NOT EXISTS idx_reports_created ON reports(created_at);

-- Responders table (additional info for responder users)
CREATE TABLE IF NOT EXISTS responders (
    user_id VARCHAR(100) PRIMARY KEY REFERENCES users(id),
    responder_type VARCHAR(100) NOT NULL, -- police, medical, fire, ngos, etc.
    organization_name VARCHAR(255),
    badge_number VARCHAR(50),
    skills TEXT[], -- Array of skills/certifications
    availability_status VARCHAR(50) DEFAULT 'available' CHECK (availability_status IN ('available', 'busy', 'offline')),
    current_location GEOGRAPHY(POINT, 4326),
    coverage_area GEOGRAPHY(POLYGON, 4326), -- Area they can respond to
    response_radius_km INTEGER DEFAULT 50,
    contact_methods JSONB, -- Preferred contact methods
    equipment_available TEXT[],
    languages_spoken TEXT[],
    certifications JSONB,
    emergency_contact JSONB,
    is_verified BOOLEAN DEFAULT false,
    verified_by VARCHAR(100) REFERENCES users(id),
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for responders
CREATE INDEX IF NOT EXISTS idx_responders_type ON responders(responder_type);
CREATE INDEX IF NOT EXISTS idx_responders_availability ON responders(availability_status);
CREATE INDEX IF NOT EXISTS idx_responders_location ON responders USING GIST(current_location);
CREATE INDEX IF NOT EXISTS idx_responders_coverage ON responders USING GIST(coverage_area);

-- Resources table (available resources for disaster response)
CREATE TABLE IF NOT EXISTS resources (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(100) NOT NULL, -- medical, food, water, shelter, equipment, etc.
    category VARCHAR(100),
    quantity INTEGER NOT NULL,
    available_quantity INTEGER NOT NULL,
    unit VARCHAR(50),
    location GEOGRAPHY(POINT, 4326),
    location_description TEXT,
    owner_type VARCHAR(50) CHECK (owner_type IN ('government', 'ngo', 'private', 'individual')),
    owner_id VARCHAR(100), -- Reference to user or organization
    owner_contact JSONB,
    availability_status VARCHAR(50) DEFAULT 'available' CHECK (availability_status IN ('available', 'reserved', 'allocated', 'unavailable')),
    expiry_date DATE,
    specifications JSONB,
    images TEXT[],
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for resources
CREATE INDEX IF NOT EXISTS idx_resources_type ON resources(type);
CREATE INDEX IF NOT EXISTS idx_resources_category ON resources(category);
CREATE INDEX IF NOT EXISTS idx_resources_owner ON resources(owner_id);
CREATE INDEX IF NOT EXISTS idx_resources_location ON resources USING GIST(location);
CREATE INDEX IF NOT EXISTS idx_resources_availability ON resources(availability_status);

-- Assignments table (responder assignments to incidents)
CREATE TABLE IF NOT EXISTS assignments (
    id VARCHAR(100) PRIMARY KEY,
    incident_id VARCHAR(100) REFERENCES incidents(id),
    responder_id VARCHAR(100) REFERENCES users(id),
    assigned_by VARCHAR(100) REFERENCES users(id),
    assignment_type VARCHAR(100), -- primary, backup, support
    priority INTEGER DEFAULT 1,
    status VARCHAR(50) DEFAULT 'assigned' CHECK (status IN ('assigned', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled')),
    estimated_arrival TIMESTAMP WITH TIME ZONE,
    actual_arrival TIMESTAMP WITH TIME ZONE,
    estimated_duration INTEGER, -- in minutes
    notes TEXT,
    location_enroute GEOGRAPHY(POINT, 4326), -- Current location while enroute
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for assignments
CREATE INDEX IF NOT EXISTS idx_assignments_incident ON assignments(incident_id);
CREATE INDEX IF NOT EXISTS idx_assignments_responder ON assignments(responder_id);
CREATE INDEX IF NOT EXISTS idx_assignments_status ON assignments(status);
CREATE INDEX IF NOT EXISTS idx_assignments_priority ON assignments(priority);
CREATE INDEX IF NOT EXISTS idx_assignments_created ON assignments(created_at);

-- Verification queue table (for crowd-sourced verification)
CREATE TABLE IF NOT EXISTS verification_queue (
    id VARCHAR(100) PRIMARY KEY,
    report_id VARCHAR(100) REFERENCES reports(id),
    verifier_id VARCHAR(100) REFERENCES users(id),
    verification_type VARCHAR(50) CHECK (verification_type IN ('image', 'location', 'duplicate', 'severity')),
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    verification_result VARCHAR(50) CHECK (verification_result IN ('verified', 'rejected', 'uncertain')),
    confidence_score DECIMAL(3, 2),
    notes TEXT,
    reward_points INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for verification queue
CREATE INDEX IF NOT EXISTS idx_verification_report ON verification_queue(report_id);
CREATE INDEX IF NOT EXISTS idx_verification_verifier ON verification_queue(verifier_id);
CREATE INDEX IF NOT EXISTS idx_verification_type ON verification_queue(verification_type);
CREATE INDEX IF NOT EXISTS idx_verification_status ON verification_queue(verification_result);

-- Notifications table
CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(100) PRIMARY KEY,
    user_id VARCHAR(100) REFERENCES users(id),
    type VARCHAR(100) NOT NULL, -- incident_update, assignment, verification_request, etc.
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    data JSONB, -- Additional notification data
    channels VARCHAR(50)[] DEFAULT ARRAY['push'], -- push, sms, email, whatsapp
    priority VARCHAR(20) DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'critical')),
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'failed')),
    sent_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    read_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for notifications
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(type);
CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(status);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at);

-- Audit log table
CREATE TABLE IF NOT EXISTS audit_log (
    id VARCHAR(100) PRIMARY KEY,
    user_id VARCHAR(100) REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100), -- user, incident, report, etc.
    resource_id VARCHAR(100),
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    session_id VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for audit log
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_resource ON audit_log(resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);

-- IoT sensors table
CREATE TABLE IF NOT EXISTS iot_sensors (
    id VARCHAR(100) PRIMARY KEY,
    sensor_type VARCHAR(100) NOT NULL, -- water_level, seismic, wind_speed, temperature, etc.
    name VARCHAR(255),
    location GEOGRAPHY(POINT, 4326) NOT NULL,
    location_description TEXT,
    owner_organization VARCHAR(255),
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'maintenance', 'error')),
    last_reading JSONB,
    last_reading_at TIMESTAMP WITH TIME ZONE,
    battery_level INTEGER CHECK (battery_level >= 0 AND battery_level <= 100),
    calibration_settings JSONB,
    alert_thresholds JSONB,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for IoT sensors
CREATE INDEX IF NOT EXISTS idx_sensors_type ON iot_sensors(sensor_type);
CREATE INDEX IF NOT EXISTS idx_sensors_location ON iot_sensors USING GIST(location);
CREATE INDEX IF NOT EXISTS idx_sensors_status ON iot_sensors(status);

-- Sensor readings table
CREATE TABLE IF NOT EXISTS sensor_readings (
    id VARCHAR(100) PRIMARY KEY,
    sensor_id VARCHAR(100) REFERENCES iot_sensors(id),
    reading_data JSONB NOT NULL,
    reading_value DECIMAL(10, 3),
    reading_unit VARCHAR(50),
    quality_score DECIMAL(3, 2), -- Data quality assessment
    location GEOGRAPHY(POINT, 4326),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for sensor readings
CREATE INDEX IF NOT EXISTS idx_readings_sensor ON sensor_readings(sensor_id);
CREATE INDEX IF NOT EXISTS idx_readings_created ON sensor_readings(created_at);
CREATE INDEX IF NOT EXISTS idx_readings_value ON sensor_readings(reading_value);

-- Geographic regions table (for administrative boundaries)
CREATE TABLE IF NOT EXISTS geographic_regions (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(100) NOT NULL, -- state, district, taluka, village
    parent_id VARCHAR(100) REFERENCES geographic_regions(id),
    boundary GEOGRAPHY(MULTIPOLYGON, 4326),
    centroid GEOGRAPHY(POINT, 4326),
    area_sqkm DECIMAL(15, 2),
    population INTEGER,
    administrative_code VARCHAR(50),
    emergency_contacts JSONB,
    risk_profile JSONB,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for geographic regions
CREATE INDEX IF NOT EXISTS idx_regions_type ON geographic_regions(type);
CREATE INDEX IF NOT EXISTS idx_regions_parent ON geographic_regions(parent_id);
CREATE INDEX IF NOT EXISTS idx_regions_boundary ON geographic_regions USING GIST(boundary);
CREATE INDEX IF NOT EXISTS idx_regions_centroid ON geographic_regions USING GIST(centroid);

-- Function to create user ID with role prefix
CREATE OR REPLACE FUNCTION create_user_id(role VARCHAR) RETURNS VARCHAR AS $$
BEGIN
    RETURN role || '_' || EXTRACT(EPOCH FROM NOW())::BIGINT || '_' || substring(md5(random()::text), 1, 8);
END;
$$ LANGUAGE plpgsql;

-- Function to calculate distance between two points
CREATE OR REPLACE FUNCTION calculate_distance(
    point1 GEOGRAPHY,
    point2 GEOGRAPHY
) RETURNS FLOAT AS $$
BEGIN
    RETURN ST_Distance(point1, point2) / 1000; -- Return distance in kilometers
END;
$$ LANGUAGE plpgsql;

-- Function to find incidents within radius
CREATE OR REPLACE FUNCTION find_incidents_within_radius(
    center_point GEOGRAPHY,
    radius_km FLOAT
) RETURNS TABLE (
    incident_id VARCHAR,
    distance_km FLOAT
) AS $$
BEGIN
    RETURN QUERY
    SELECT i.id, ST_Distance(i.location, center_point) / 1000 AS distance_km
    FROM incidents i
    WHERE ST_DWithin(i.location, center_point, radius_km * 1000)
    ORDER BY distance_km;
END;
$$ LANGUAGE plpgsql;

-- Function to update user reputation score
CREATE OR REPLACE FUNCTION update_user_reputation(
    user_id VARCHAR,
    score_change INTEGER
) RETURNS VOID AS $$
BEGIN
    UPDATE users 
    SET reputation_score = GREATEST(0, LEAST(1000, reputation_score + score_change)),
        updated_at = NOW()
    WHERE id = user_id;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for all tables with updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_incidents_updated_at BEFORE UPDATE ON incidents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reports_updated_at BEFORE UPDATE ON reports
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_responders_updated_at BEFORE UPDATE ON responders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_resources_updated_at BEFORE UPDATE ON resources
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_assignments_updated_at BEFORE UPDATE ON assignments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_verification_queue_updated_at BEFORE UPDATE ON verification_queue
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_notifications_updated_at BEFORE UPDATE ON notifications
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_iot_sensors_updated_at BEFORE UPDATE ON iot_sensors
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_geographic_regions_updated_at BEFORE UPDATE ON geographic_regions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default admin user (password: admin123)
INSERT INTO users (id, phone, email, password, name, role, organization, is_active, reputation_score)
VALUES ('admin_1', '+919999999999', 'admin@ndma.gov.in', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/RK.PJ/..G', 'System Administrator', 'super_admin', 'NDMA', true, 1000)
ON CONFLICT (id) DO NOTHING;

-- Insert sample geographic regions (states of India)
INSERT INTO geographic_regions (id, name, type, administrative_code, centroid, risk_profile) VALUES
('IN-AP', 'Andhra Pradesh', 'state', 'AP', ST_GeogFromText('POINT(79.7400 15.9129)'), '{"flood_risk": "high", "cyclone_risk": "very_high"}'),
('IN-AR', 'Arunachal Pradesh', 'state', 'AR', ST_GeogFromText('POINT(94.7278 27.1004)'), '{"earthquake_risk": "very_high", "landslide_risk": "high"}'),
('IN-AS', 'Assam', 'state', 'AS', ST_GeogFromText('POINT(92.9376 26.2006)'), '{"flood_risk": "very_high", "earthquake_risk": "high"}'),
('IN-BR', 'Bihar', 'state', 'BR', ST_GeogFromText('POINT(85.3131 25.0961)'), '{"flood_risk": "very_high"}'),
('IN-CT', 'Chhattisgarh', 'state', 'CT', ST_GeogFromText('POINT(81.8661 21.2787)'), '{"naxal_risk": "high"}'),
('IN-GA', 'Goa', 'state', 'GA', ST_GeogFromText('POINT(74.1240 15.2993)'), '{"cyclone_risk": "medium"}'),
('IN-GJ', 'Gujarat', 'state', 'GJ', ST_GeogFromText('POINT(71.1924 22.2587)'), '{"cyclone_risk": "high", "drought_risk": "high"}'),
('IN-HR', 'Haryana', 'state', 'HR', ST_GeogFromText('POINT(76.0856 29.0588)'), '{"heatwave_risk": "high"}'),
('IN-HP', 'Himachal Pradesh', 'state', 'HP', ST_GeogFromText('POINT(77.1734 31.1048)'), '{"landslide_risk": "very_high", "snowstorm_risk": "high"}'),
('IN-JK', 'Jammu and Kashmir', 'state', 'JK', ST_GeogFromText('POINT(75.3412 34.2996)'), '{"earthquake_risk": "very_high", "terrorism_risk": "high"}'),
('IN-JH', 'Jharkhand', 'state', 'JH', ST_GeogFromText('POINT(85.2799 23.6102)'), '{"naxal_risk": "very_high"}'),
('IN-KA', 'Karnataka', 'state', 'KA', ST_GeogFromText('POINT(75.7139 15.3173)'), '{"flood_risk": "medium", "drought_risk": "high"}'),
('IN-KL', 'Kerala', 'state', 'KL', ST_GeogFromText('POINT(76.2711 10.8505)'), '{"landslide_risk": "high", "flood_risk": "high"}'),
('IN-MP', 'Madhya Pradesh', 'state', 'MP', ST_GeogFromText('POINT(78.6569 22.9734)'), '{"heatwave_risk": "high"}'),
('IN-MH', 'Maharashtra', 'state', 'MH', ST_GeogFromText('POINT(75.7139 19.7515)'), '{"drought_risk": "very_high", "flood_risk": "medium"}'),
('IN-MN', 'Manipur', 'state', 'MN', ST_GeogFromText('POINT(93.9063 24.6637)'), '{"earthquake_risk": "high", "terrorism_risk": "medium"}'),
('IN-ML', 'Meghalaya', 'state', 'ML', ST_GeogFromText('POINT(91.3662 25.4670)'), '{"landslide_risk": "very_high", "flood_risk": "high"}'),
('IN-MZ', 'Mizoram', 'state', 'MZ', ST_GeogFromText('POINT(92.9376 23.1645)'), '{"landslide_risk": "high"}'),
('IN-NL', 'Nagaland', 'state', 'NL', ST_GeogFromText('POINT(94.5624 26.1584)'), '{"earthquake_risk": "high"}'),
('IN-OR', 'Odisha', 'state', 'OR', ST_GeogFromText('POINT(84.8033 20.9517)'), '{"cyclone_risk": "very_high", "flood_risk": "high"}'),
('IN-PB', 'Punjab', 'state', 'PB', ST_GeogFromText('POINT(75.3412 31.1471)'), '{"terrorism_risk": "medium", "heatwave_risk": "high"}'),
('IN-RJ', 'Rajasthan', 'state', 'RJ', ST_GeogFromText('POINT(74.2179 27.0238)'), '{"drought_risk": "very_high", "heatwave_risk": "very_high"}'),
('IN-SK', 'Sikkim', 'state', 'SK', ST_GeogFromText('POINT(88.5122 27.5330)'), '{"landslide_risk": "very_high", "earthquake_risk": "very_high"}'),
('IN-TN', 'Tamil Nadu', 'state', 'TN', ST_GeogFromText('POINT(78.6569 11.1271)'), '{"cyclone_risk": "very_high", "flood_risk": "medium"}'),
('IN-TG', 'Telangana', 'state', 'TG', ST_GeogFromText('POINT(79.7400 17.1232)'), '{"heatwave_risk": "very_high"}'),
('IN-TR', 'Tripura', 'state', 'TR', ST_GeogFromText('POINT(91.9882 23.9408)'), '{"flood_risk": "high"}'),
('IN-UP', 'Uttar Pradesh', 'state', 'UP', ST_GeogFromText('POINT(80.9462 26.8467)'), '{"flood_risk": "high", "heatwave_risk": "high"}'),
('IN-UT', 'Uttarakhand', 'state', 'UT', ST_GeogFromText('POINT(79.0193 30.0668)'), '{"landslide_risk": "very_high", "flood_risk": "high", "earthquake_risk": "high"}'),
('IN-WB', 'West Bengal', 'state', 'WB', ST_GeogFromText('POINT(87.8550 22.9868)'), '{"cyclone_risk": "very_high", "flood_risk": "very_high"}')
ON CONFLICT (id) DO NOTHING;

-- Create materialized view for incident statistics
CREATE MATERIALIZED VIEW IF NOT EXISTS incident_statistics AS
SELECT 
    DATE_TRUNC('hour', created_at) as hour,
    incident_type,
    severity,
    status,
    COUNT(*) as incident_count,
    AVG(population_affected) as avg_population_affected,
    SUM(population_affected) as total_population_affected,
    AVG(estimated_damage) as avg_estimated_damage,
    SUM(estimated_damage) as total_estimated_damage
FROM incidents
WHERE created_at >= NOW() - INTERVAL '30 days'
GROUP BY DATE_TRUNC('hour', created_at), incident_type, severity, status;

-- Create materialized view for responder availability
CREATE MATERIALIZED VIEW IF NOT EXISTS responder_availability AS
SELECT 
    r.user_id,
    r.responder_type,
    r.availability_status,
    r.current_location,
    r.response_radius_km,
    u.name,
    u.phone,
    u.reputation_score,
    COUNT(a.id) as active_assignments
FROM responders r
JOIN users u ON r.user_id = u.id
LEFT JOIN assignments a ON r.user_id = a.responder_id AND a.status IN ('assigned', 'accepted', 'in_progress')
WHERE u.is_active = true
GROUP BY r.user_id, r.responder_type, r.availability_status, r.current_location, r.response_radius_km, u.name, u.phone, u.reputation_score;

-- Refresh materialized views periodically
CREATE OR REPLACE FUNCTION refresh_materialized_views()
RETURNS VOID AS $$
BEGIN
    REFRESH MATERIALIZED VIEW incident_statistics;
    REFRESH MATERIALIZED VIEW responder_availability;
END;
$$ LANGUAGE plpgsql;