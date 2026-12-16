#ifndef __DiplomskiRad__Data__
#define __DiplomskiRad__Data__

enum DatasetType
{
    CAB,
    AP
};

struct point
{
    double x;
    double y;
};

class Data
{
public:
    DatasetType datasetType;
    
    int n;
    int p;
    int k;
    
    point* positions;
    double** distances;
    double** amounts;
    
    double collectionCost;
    double transferCost;
    double distributionCost;
    
    Data(DatasetType dt);
    ~Data();
        
    void calculateDistances();
    
    double getCost(int i, int j, double amount);
    double getCollectionCost(int i, int j, double amount);
    double getTransferCost(int i, int j, double amount);
    double getDistributionCost(int i, int j, double amount);
    double getTotalCost(int start, int hubA, int hubB, int end);
};

#endif
